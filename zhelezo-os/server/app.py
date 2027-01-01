#!/usr/bin/env python3
"""ЖелезоOS backend.

Отдаёт живые показатели сервера и состояние тамагочи «Сервер-тян».
Только стандартная библиотека Python 3.8+, никаких pip install.

Запуск на сервере (за nginx):   python3 server/app.py
Локальная разработка (сам раздаёт static/):   python3 server/app.py --dev
"""
import argparse
import collections
import glob
import hashlib
import hmac
import json
import mimetypes
import os
import platform
import random
import re
import secrets
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
HOST = os.environ.get("ZHELEZO_HOST", "127.0.0.1")
PORT = int(os.environ.get("ZHELEZO_PORT", "8787"))
DATA_DIR = os.environ.get("ZHELEZO_DATA", os.path.join(HERE, "..", "data"))
STATIC_DIR = os.path.realpath(os.path.join(HERE, "..", "static"))
ADMIN_TOKEN = os.environ.get("ZHELEZO_ADMIN_TOKEN", "")
TICK = 2.0                 # как часто снимаем показатели, сек
MAX_STREAMS = 300          # максимум одновременных SSE-подключений
MAX_BODY = 4096
API_LEVEL = 3              # что умеет бэкенд: по этому числу фронтенд показывает новые программы
DIARY_DAYS = 90            # сколько дней хранит дневник Сервер-тян

# Сколько секунд ждать между действиями одного посетителя
COOLDOWN = {"feed": 8, "pet": 2, "wake": 60, "bsod": 30, "visit": 600, "guestbook": 60, "score": 3, "paint": 60, "poll": 2}

# Игры с таблицами рекордов: максимум правдоподобного результата и направление сортировки
GAMES = {
    "runner": (500000, "desc"), "cable": (200000, "desc"), "firewall": (3000000, "desc"), "dust": (2000000, "desc"),
    "sweeper1": (9999, "asc"), "sweeper2": (9999, "asc"), "sweeper3": (9999, "asc"), "paste": (100, "desc"),
    "belt": (1000000, "desc"),
}
# Опросы форума: код опроса -> число вариантов. Тексты вопросов и ответов лежат в статике (web/forum/polls.js);
# сюда приходит и отсюда уходит только номер варианта. Свободного текста нет, поэтому и модерировать нечего.
POLLS = {"bolts": 5, "tape": 4, "firstpc": 4, "rgb": 4}
POLL_VOTERS_MAX = 20000    # столько голосов хранит один опрос; новых потом не принимает, а менять свой можно
# Погода там, где стоит сервер (по умолчанию Хельсинки)
WEATHER_LAT = os.environ.get("ZHELEZO_LAT", "60.17")
WEATHER_LON = os.environ.get("ZHELEZO_LON", "24.94")
WEATHER_CITY = os.environ.get("ZHELEZO_CITY", "Хельсинки")
PAINT_SIZE = 32

ADJ = ["Дерзкий", "Сонный", "Горячий", "Разогнанный", "Тихий", "Пыльный", "Блестящий",
       "Хитрый", "Ламповый", "Бесшумный", "Перегретый", "Квантовый", "Вежливый",
       "Загадочный", "Пушистый", "Отважный", "Бодрый", "Сияющий", "Задумчивый", "Шустрый"]
NOUN = ["Конденсатор", "Кулер", "Радиатор", "Болтик", "Транзистор", "Резистор", "Дроссель",
        "Процессор", "Джампер", "Кабель", "Винчестер", "Модуль", "Чипсет", "Сокет",
        "Вентилятор", "Разъём", "Шлейф", "Дисковод", "Пиксель", "Термодатчик"]


# --------------------------------------------------------------------------- stats
def _read(path, default=""):
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return default


class Sampler:
    """Снимает показатели из /proc и /sys. На не-Linux генерирует демо-данные."""

    def __init__(self):
        self.linux = os.path.exists("/proc/stat")
        self.prev_cpu = None
        self.prev_net = None
        self.prev_t = None
        self.static = self._static()
        self.data = {}
        self.sample()

    def _static(self):
        info = {"os": platform.system(), "kernel": platform.release(), "arch": platform.machine(),
                "cores": os.cpu_count() or 1, "cpuModel": platform.processor() or "Неизвестный камень"}
        if self.linux:
            m = re.search(r'^PRETTY_NAME="?([^"\n]+)"?', _read("/etc/os-release"), re.M)
            if m:
                info["os"] = m.group(1)
            cpu = _read("/proc/cpuinfo")
            m = re.search(r"^(?:model name|Hardware|Model)\s*:\s*(.+)$", cpu, re.M)
            if m:
                info["cpuModel"] = re.sub(r"\s+", " ", m.group(1)).strip()
            else:  # ARM: модели в /proc/cpuinfo нет, спрашиваем lscpu
                try:
                    import subprocess
                    out = subprocess.run(["lscpu"], capture_output=True, text=True, timeout=3,
                                         env={"LC_ALL": "C", "PATH": "/usr/bin:/bin"}).stdout
                    model = re.search(r"^Model name:\s*(.+)$", out, re.M)
                    vendor = re.search(r"^Vendor ID:\s*(.+)$", out, re.M)
                    if model:
                        info["cpuModel"] = " ".join(x.group(1).strip() for x in (vendor, model) if x)
                except (OSError, subprocess.SubprocessError):
                    pass
        return info

    def _cpu(self):
        parts = _read("/proc/stat").split("\n", 1)[0].split()[1:]
        vals = [int(x) for x in parts[:8]]
        idle = vals[3] + vals[4]
        return idle, sum(vals)

    def _net(self):
        rx = tx = 0
        for line in _read("/proc/net/dev").splitlines()[2:]:
            if ":" not in line:
                continue
            name, rest = line.split(":", 1)
            if name.strip() == "lo":
                continue
            cols = rest.split()
            rx += int(cols[0])
            tx += int(cols[8])
        return rx, tx

    def _mem(self):
        mi = {}
        for line in _read("/proc/meminfo").splitlines():
            k, _, v = line.partition(":")
            try:
                mi[k] = int(v.split()[0]) * 1024
            except (IndexError, ValueError):
                pass
        total = mi.get("MemTotal", 0)
        avail = mi.get("MemAvailable", mi.get("MemFree", 0))
        st, sf = mi.get("SwapTotal", 0), mi.get("SwapFree", 0)
        return {"total": total, "used": max(0, total - avail)}, {"total": st, "used": max(0, st - sf)}

    def _temp(self):
        best = None
        paths = glob.glob("/sys/class/thermal/thermal_zone*/temp") + glob.glob("/sys/class/hwmon/hwmon*/temp*_input")
        for p in paths:
            try:
                t = int(_read(p, "0").strip()) / 1000.0
            except ValueError:
                continue
            if 1 < t < 125 and (best is None or t > best):
                best = t
        return round(best, 1) if best is not None else None

    def _disk(self):
        try:
            st = os.statvfs("/")
            total = st.f_blocks * st.f_frsize
            return {"total": total, "used": total - st.f_bfree * st.f_frsize}
        except (AttributeError, OSError):
            return {"total": 512 * 2**30, "used": 498 * 2**30}

    def sample(self):
        now = time.time()
        if not self.linux:
            self.data = self._demo(now)
            return
        idle, total = self._cpu()
        rx, tx = self._net()
        cpu = 0.0
        rxr = txr = 0.0
        if self.prev_cpu:
            di, dt_ = idle - self.prev_cpu[0], total - self.prev_cpu[1]
            cpu = 100.0 * (1 - di / dt_) if dt_ > 0 else 0.0
            el = max(0.001, now - self.prev_t)
            rxr = max(0, rx - self.prev_net[0]) / el
            txr = max(0, tx - self.prev_net[1]) / el
        self.prev_cpu, self.prev_net, self.prev_t = (idle, total), (rx, tx), now
        mem, swap = self._mem()
        la = _read("/proc/loadavg", "0 0 0 0/0").split()
        try:
            uptime = float(_read("/proc/uptime", "0").split()[0])
        except (IndexError, ValueError):
            uptime = 0.0
        self.data = {
            "cpu": round(max(0.0, min(100.0, cpu)), 1),
            "load": [float(x) for x in la[:3]],
            "procs": int(la[3].split("/")[1]) if "/" in la[3] else 0,
            "mem": mem, "swap": swap, "disk": self._disk(),
            "net": {"rx": round(rxr), "tx": round(txr)},
            "temp": self._temp(), "uptime": round(uptime),
        }

    def _demo(self, now):
        import math
        w = math.sin(now / 37) * 0.5 + 0.5
        spike = 45 if int(now / 20) % 9 == 0 else 0
        gb = 2**30
        return {
            "cpu": round(min(100, 8 + 25 * w + random.random() * 8 + spike), 1),
            "load": [round(0.3 + w, 2), round(0.4 + w * 0.7, 2), round(0.5, 2)],
            "procs": 180 + int(w * 20),
            "mem": {"total": 8 * gb, "used": int((3.1 + w) * gb)},
            "swap": {"total": 2 * gb, "used": int(0.1 * gb)},
            "disk": {"total": 80 * gb, "used": int(31.4 * gb)},
            "net": {"rx": int(20000 + 90000 * w), "tx": int(8000 + 30000 * (1 - w))},
            "temp": round(41 + 12 * w + spike / 4, 1),
            "uptime": int(now - START_TIME + 3 * 86400 + 7200),
        }


# --------------------------------------------------------------------------- state
START_TIME = time.time()


class Hub:
    def __init__(self):
        self.lock = threading.Lock()
        self.cond = threading.Condition(self.lock)
        self.version = 0
        self.dirty = False
        self.streams = {}          # ip -> число подключений
        self.countries = {}        # ip -> код страны (из Cloudflare)
        self.cursors = {}          # ip -> {nick, x, y, t, cc}
        self.cur_lock = threading.Lock()
        self.cur_cond = threading.Condition(self.cur_lock)
        self.cur_ver = 0
        self.weather = None
        self.limits = {}           # (ip, action) -> время последнего действия
        self._snap_cache = (-1, b"")
        self.sampler = Sampler()
        self.history = collections.deque(maxlen=90)   # ~3 минуты при TICK=2
        self._diary_mark = 0.0     # когда дневник последний раз просил сохранить себя на диск
        self.state = self._load()

    # ---- persistence
    def _path(self):
        return os.path.join(DATA_DIR, "state.json")

    def _load(self):
        now = time.time()
        base = {
            "salt": secrets.token_hex(16),
            "counters": {"visits": 0, "feeds": 0, "pets": 0, "wakes": 0, "bsods": 0, "messages": 0},
            "pet": {"satiety": 70.0, "satiety_t": now, "love": 50.0, "love_t": now, "awake_until": 0},
            "events": [], "guestbook": [], "next_id": 1, "scores": {}, "paint": [],
            "diary": {}, "atlas": {}, "polls": {},
        }
        try:
            with open(self._path(), "r", encoding="utf-8") as f:
                saved = json.load(f)
            for k, v in saved.items():
                if isinstance(v, dict) and isinstance(base.get(k), dict):
                    base[k].update(v)
                else:
                    base[k] = v
        except (OSError, ValueError):
            self.dirty = True
        return base

    def save_if_dirty(self):
        with self.lock:
            if not self.dirty:
                return
            blob = json.dumps(self.state, ensure_ascii=False)
            self.dirty = False
        os.makedirs(DATA_DIR, exist_ok=True)
        tmp = self._path() + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(blob)
        os.replace(tmp, self._path())

    # ---- helpers (вызывать под self.lock)
    def nick(self, ip):
        h = hashlib.sha256((self.state["salt"] + ip).encode()).digest()
        return f"{ADJ[h[0] % len(ADJ)]} {NOUN[h[1] % len(NOUN)]}"

    def _pet_now(self):
        p, now = self.state["pet"], time.time()
        sat = max(0.0, p["satiety"] - (now - p["satiety_t"]) / 90.0)   # -1 каждые 1.5 мин
        love = max(0.0, p["love"] - (now - p["love_t"]) / 60.0)        # -1 каждую минуту
        return sat, love

    def _event(self, etype, ip, **extra):
        ev = {"id": self.state["next_id"], "t": int(time.time()), "type": etype, "nick": self.nick(ip), **extra}
        self.state["next_id"] += 1
        self.state["events"] = (self.state["events"] + [ev])[-30:]

    def _bump(self):
        self.version += 1
        self.dirty = True
        self.cond.notify_all()

    def _limited(self, ip, action):
        key, now = (ip, action), time.time()
        last = self.limits.get(key, 0)
        wait = COOLDOWN[action] - (now - last)
        if wait > 0:
            return int(wait) + 1
        self.limits[key] = now
        return 0

    # ---- public API
    def tick(self):
        self.sampler.sample()
        d = self.sampler.data
        with self.lock:
            mem = d["mem"]
            self.history.append({"t": int(time.time()), "cpu": d["cpu"],
                                 "mem": round(100.0 * mem["used"] / mem["total"], 1) if mem["total"] else 0,
                                 "rx": d["net"]["rx"], "tx": d["net"]["tx"], "temp": d["temp"]})
            self.version += 1
            self.cond.notify_all()
            if len(self.limits) > 20000:
                cutoff = time.time() - 600
                self.limits = {k: v for k, v in self.limits.items() if v > cutoff}
            try:
                self._diary_tick(d, time.time())
            except Exception as e:  # дневник не должен останавливать живой поток
                sys.stderr.write(f"diary tick error: {e!r}\n")

    def snapshot(self):
        with self.lock:
            if self._snap_cache[0] == self.version:
                return self._snap_cache[1]
            sat, love = self._pet_now()
            lt = time.localtime()
            snap = dict(self.sampler.data)
            snap.update({
                "v": self.version, "t": int(time.time()), "demo": not self.sampler.linux, "api": API_LEVEL,
                "sys": self.sampler.static,
                "hour": lt.tm_hour, "tz": int(lt.tm_gmtoff / 60) if hasattr(lt, "tm_gmtoff") else 0,
                "online": len(self.streams),
                "countries": sorted(collections.Counter(self.countries.get(i, "") for i in self.streams).items(),
                                    key=lambda x: -x[1])[:12],
                "weather": self.weather,
                "counters": self.state["counters"],
                "pet": {"satiety": round(sat, 1), "love": round(love, 1),
                        "awake": self.state["pet"]["awake_until"] > time.time()},
                "events": self.state["events"][-12:],
            })
            blob = json.dumps(snap, ensure_ascii=False).encode()
            self._snap_cache = (self.version, blob)
            return blob

    def action(self, ip, kind):
        if kind not in ("feed", "pet", "wake", "bsod", "visit"):
            return 400, {"error": "unknown action"}
        with self.lock:
            wait = self._limited(ip, kind)
            if wait:
                return 429, {"error": "cooldown", "retry": wait}
            p, now = self.state["pet"], time.time()
            c = self.state["counters"]
            sat, love = self._pet_now()
            if kind == "feed":
                p["satiety"], p["satiety_t"] = min(100.0, sat + 6), now
                c["feeds"] += 1
            elif kind == "pet":
                p["love"], p["love_t"] = min(100.0, love + 3), now
                c["pets"] += 1
            elif kind == "wake":
                p["awake_until"] = now + 300
                c["wakes"] += 1
            elif kind == "bsod":
                c["bsods"] += 1
            elif kind == "visit":
                c["visits"] += 1
            self._diary_count(kind + "s")
            if kind != "pet" or c["pets"] % 5 == 1:   # поглаживания не спамят ленту
                self._event(kind, ip)
            self._bump()
            return 200, {"ok": True, "nick": self.nick(ip), "visits": c["visits"]}

    def guestbook_list(self):
        with self.lock:
            return list(reversed(self.state["guestbook"][-100:]))

    def guestbook_add(self, ip, name, text):
        name = re.sub(r"[\x00-\x1f\x7f]", "", str(name or "")).strip()[:24]
        text = re.sub(r"[\x00-\x09\x0b-\x1f\x7f]", "", str(text or "")).strip()
        text = re.sub(r"\n{3,}", "\n\n", text)[:300]
        if len(text) < 2:
            return 400, {"error": "Сообщение слишком короткое"}
        if re.search(r"https?://|www\.|\[url|<a\s", text + " " + name, re.I):
            return 400, {"error": "Ссылки тут не принимаются, сенпай"}
        with self.lock:
            wait = self._limited(ip, "guestbook")
            if wait:
                return 429, {"error": f"Подожди {wait} сек перед новой записью", "retry": wait}
            entry = {"id": self.state["next_id"], "t": int(time.time()),
                     "name": name or self.nick(ip), "nick": self.nick(ip), "text": text}
            self.state["next_id"] += 1
            self.state["guestbook"] = (self.state["guestbook"] + [entry])[-500:]
            self.state["counters"]["messages"] += 1
            self._diary_count("messages")
            self._event("guestbook", ip)
            self._bump()
            return 200, {"ok": True, "entry": entry}

    def guestbook_delete(self, entry_id):
        with self.lock:
            before = len(self.state["guestbook"])
            self.state["guestbook"] = [e for e in self.state["guestbook"] if e["id"] != entry_id]
            if len(self.state["guestbook"]) == before:
                return 404, {"error": "not found"}
            self._bump()
            return 200, {"ok": True}


    # ---- рекорды
    def score_add(self, ip, game, score):
        if game not in GAMES:
            return 400, {"error": "unknown game"}
        try:
            score = int(score)
        except (TypeError, ValueError):
            return 400, {"error": "bad score"}
        cap, order = GAMES[game]
        if not 0 < score <= cap:
            return 400, {"error": "bad score"}
        better = (lambda a, b: a < b) if order == "asc" else (lambda a, b: a > b)
        with self.lock:
            wait = self._limited(ip, "score")
            if wait:
                return 429, {"error": "cooldown", "retry": wait}
            nick, now = self.nick(ip), int(time.time())
            board = self.state["scores"].setdefault(game, [])
            mine = next((e for e in board if e["nick"] == nick), None)
            improved = False
            if mine is None:
                board.append({"nick": nick, "score": score, "t": now})
                improved = True
            elif better(score, mine["score"]):
                mine.update(score=score, t=now)
                improved = True
            board.sort(key=lambda e: (e["score"] if order == "asc" else -e["score"], e["t"]))
            del board[20:]
            rank = next((i + 1 for i, e in enumerate(board) if e["nick"] == nick), None)
            if improved:
                if rank and rank <= 3:
                    self._event("record", ip, game=game, score=score, rank=rank)
                    self._diary_count("records")
                self._bump()
            return 200, {"ok": True, "rank": rank, "improved": improved, "top": board[:10], "nick": nick}

    def scores(self):
        with self.lock:
            return {g: self.state["scores"].get(g, [])[:10] for g in GAMES}

    # ---- опросы форума
    # Один посетитель — один голос в опросе; передумал — голос заменяется. Чтобы это проверять, хранится не адрес,
    # а его короткий солёный хеш (как у ников). Наружу отдаются только числа по вариантам и «за что голосовал ты».
    def _voter(self, ip):
        return hashlib.sha256((self.state["salt"] + "|poll|" + ip).encode()).hexdigest()[:16]

    def _poll_votes(self, pid):     # вызывать под self.lock
        store = self.state.get("polls")
        if not isinstance(store, dict):     # битый state.json не должен ронять опросы
            store = self.state["polls"] = {}
        votes = store.get(pid)
        if not isinstance(votes, dict):
            votes = store[pid] = {}
        return votes

    def polls(self, ip):
        with self.lock:
            me, out = self._voter(ip), {}
            for pid, n in POLLS.items():
                votes, counts = self._poll_votes(pid), [0] * n
                for opt in votes.values():
                    if isinstance(opt, int) and 0 <= opt < n:
                        counts[opt] += 1
                mine = votes.get(me)
                out[pid] = {"counts": counts, "mine": mine if isinstance(mine, int) and 0 <= mine < n else None}
            return out

    def poll_vote(self, ip, pid, option):
        if pid not in POLLS:
            return 400, {"error": "unknown poll"}
        if isinstance(option, bool) or not isinstance(option, int) or not 0 <= option < POLLS[pid]:
            return 400, {"error": "bad option"}
        with self.lock:
            wait = self._limited(ip, "poll")
            if wait:
                return 429, {"error": "cooldown", "retry": wait}
            votes, me = self._poll_votes(pid), self._voter(ip)
            if me not in votes and len(votes) >= POLL_VOTERS_MAX:
                return 429, {"error": "poll is full", "retry": 3600}
            votes[me] = option
            self.dirty = True       # живой снимок от голосов не меняется, поэтому без _bump
        return 200, {"ok": True, "polls": self.polls(ip)}

    # ---- курсоры гостей
    def cursor(self, ip, cc, x, y):
        try:
            x, y = round(min(1.0, max(0.0, float(x))), 3), round(min(1.0, max(0.0, float(y))), 3)
        except (TypeError, ValueError):
            return
        now = time.time()
        with self.lock:
            nick = self.nick(ip)
        with self.cur_cond:
            prev = self.cursors.get(ip)
            if prev and now - prev["t"] < 0.15:
                return
            self.cursors[ip] = {"nick": nick, "x": x, "y": y, "t": now, "cc": cc}
            self.cur_ver += 1
            self.cur_cond.notify_all()

    def cursor_list(self, me):
        now = time.time()
        with self.cur_lock:
            for k in [k for k, v in self.cursors.items() if now - v["t"] > 12]:
                del self.cursors[k]
            return [[hashlib.md5(k.encode()).hexdigest()[:8], v["nick"], v["x"], v["y"], v["cc"]]
                    for k, v in self.cursors.items() if k != me]

    # ---- ЖелезоПейнт
    def paint_add(self, ip, title, data):
        data = str(data or "")
        if not re.fullmatch(r"[0-9a-f]{%d}" % (PAINT_SIZE * PAINT_SIZE), data) or len(set(data)) < 2:
            return 400, {"error": "Пустой или битый рисунок"}
        title = re.sub(r"[\x00-\x1f\x7f]", "", str(title or "")).strip()[:24] or "Без названия"
        if re.search(r"https?://|www\.", title, re.I):
            return 400, {"error": "Ссылки тут не принимаются"}
        with self.lock:
            wait = self._limited(ip, "paint")
            if wait:
                return 429, {"error": f"Подожди {wait} сек перед следующим шедевром", "retry": wait}
            item = {"id": self.state["next_id"], "t": int(time.time()), "nick": self.nick(ip), "title": title, "data": data}
            self.state["next_id"] += 1
            self.state["paint"] = (self.state["paint"] + [item])[-120:]
            self._event("paint", ip, title=title)
            self._diary_count("paints")
            self._bump()
            return 200, {"ok": True, "item": item}

    def paint_list(self):
        with self.lock:
            return list(reversed(self.state["paint"][-60:]))

    def paint_delete(self, pid):
        with self.lock:
            before = len(self.state["paint"])
            self.state["paint"] = [e for e in self.state["paint"] if e["id"] != pid]
            if len(self.state["paint"]) == before:
                return 404, {"error": "not found"}
            self._bump()
            return 200, {"ok": True}

    # ---- дневник Сервер-тян: суточные итоги без имён и адресов (всё вызывать под self.lock)
    def _day(self):
        key = time.strftime("%Y-%m-%d")
        diary = self.state.get("diary")
        if not isinstance(diary, dict):     # битый state.json не должен навсегда сломать дневник
            diary = self.state["diary"] = {}
        day = diary.get(key)
        if not isinstance(day, dict):
            day = diary[key] = {}
            for old in sorted(diary)[:-DIARY_DAYS]:
                del diary[old]
        return day

    def _diary_count(self, field):
        try:
            day = self._day()
            day[field] = int(day.get(field, 0)) + 1
        except Exception as e:  # дневник не должен ломать само действие
            sys.stderr.write(f"diary error: {e!r}\n")

    def _diary_tick(self, d, now):
        day = self._day()
        hm = time.strftime("%H:%M")
        cpu = float(d.get("cpu") or 0.0)
        day["n"] = int(day.get("n", 0)) + 1
        day["cpuSum"] = round(float(day.get("cpuSum", 0.0)) + cpu, 1)
        if cpu > float(day.get("cpuMax", -1)):
            day["cpuMax"], day["cpuAt"] = cpu, hm
        temp = d.get("temp")
        if isinstance(temp, (int, float)) and temp > float(day.get("tempMax", -999)):
            day["tempMax"] = temp
        mem = d.get("mem") or {}
        if mem.get("total"):
            day["memMax"] = max(float(day.get("memMax", 0)), round(100.0 * mem["used"] / mem["total"], 1))
        online = len(self.streams)
        if online > int(day.get("onlineMax", 0)):
            day["onlineMax"], day["onlineAt"] = online, hm
        seen = set(day.get("cc", []))
        new = {c for c in self.countries.values() if c} - seen
        if new and len(seen) < 80:
            day["cc"] = sorted(seen | new)[:80]
        # перезагрузка: аптайм оказался заметно меньше, чем должен был натикать с прошлой отметки
        up = float(d.get("uptime") or 0)
        last = self.state.get("last_up")
        if isinstance(last, dict) and up + 120 < float(last.get("up", 0)) + (now - float(last.get("t", now))):
            day["boots"] = int(day.get("boots", 0)) + 1
        self.state["last_up"] = {"t": int(now), "up": int(up)}
        sat, _ = self._pet_now()
        if sat < 20:
            day["hungry"] = int(day.get("hungry", 0)) + 1      # в тиках по TICK секунд
        w = self.weather
        if w and isinstance(w.get("temp"), (int, float)):
            day["wMin"] = min(float(day.get("wMin", w["temp"])), w["temp"])
            day["wMax"] = max(float(day.get("wMax", w["temp"])), w["temp"])
            day["wCode"] = w.get("code")
        if now - self._diary_mark > 60:        # на диск — не чаще раза в минуту
            self._diary_mark = now
            self.dirty = True

    def diary(self):
        with self.lock:
            self._day()
            out = []
            diary = self.state["diary"]
            for key in sorted(diary, reverse=True)[:DIARY_DAYS]:
                day = diary[key]
                if not isinstance(day, dict):
                    continue
                n = int(day.get("n", 0))
                item = {k: v for k, v in day.items() if k not in ("n", "cpuSum", "hungry")}
                item["d"] = key
                item["cpuAvg"] = round(float(day.get("cpuSum", 0.0)) / n, 1) if n else None
                item["hungryMin"] = int(int(day.get("hungry", 0)) * TICK / 60)
                item["hours"] = round(n * TICK / 3600, 1)
                out.append(item)
            return {"today": time.strftime("%Y-%m-%d"), "days": out}

    # ---- атлас: из каких стран заходили за всё время (только код страны и число визитов)
    def atlas_add(self, cc):
        if not cc:
            return
        with self.lock:
            atlas = self.state.get("atlas")
            if not isinstance(atlas, dict):
                atlas = self.state["atlas"] = {}
            if cc in atlas or len(atlas) < 300:
                atlas[cc] = int(atlas.get(cc, 0)) + 1
                self.dirty = True

    def atlas(self):
        with self.lock:
            atlas = self.state.get("atlas")
            return dict(atlas) if isinstance(atlas, dict) else {}

    # ---- погода
    def fetch_weather(self):
        url = ("https://api.open-meteo.com/v1/forecast?latitude=%s&longitude=%s"
               "&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=auto" % (WEATHER_LAT, WEATHER_LON))
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "ZhelezoOS/1.0"})
            with urllib.request.urlopen(req, timeout=10) as r:
                cur = json.loads(r.read().decode("utf-8"))["current"]
            w = {"city": WEATHER_CITY, "temp": cur["temperature_2m"], "code": cur["weather_code"],
                 "wind": cur["wind_speed_10m"], "day": bool(cur["is_day"]), "t": int(time.time())}
            with self.lock:
                self.weather = w
                self.version += 1
        except Exception as e:  # сеть может моргнуть — не страшно
            sys.stderr.write(f"weather error: {e!r}\n")


HUB = None
DEV = False


# --------------------------------------------------------------------------- http
class Handler(BaseHTTPRequestHandler):
    server_version = "ZhelezoOS/1.0"
    timeout = 60

    def log_message(self, fmt, *args):
        if DEV:
            sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))

    def client_ip(self):
        ip = self.client_address[0]
        if ip in ("127.0.0.1", "::1"):
            ip = self.headers.get("X-Real-IP", ip).strip()
        return ip

    def country(self):
        cc = self.headers.get("CF-IPCountry", "").strip().upper()
        return cc if re.fullmatch(r"[A-Z]{2}", cc) and cc not in ("XX", "T1") else ""

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if code == 429 and "retry" in obj:
            self.send_header("Retry-After", str(obj["retry"]))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = 0
        if n <= 0 or n > MAX_BODY:
            return {}
        try:
            data = json.loads(self.rfile.read(n).decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except (ValueError, UnicodeDecodeError):
            return {}

    # ---- routes
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/stream":
            if "c=1" in (urlparse(self.path).query or ""):
                return self.cursor_stream()
            return self.stream()
        if path == "/api/state":
            body = HUB.snapshot()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return self.wfile.write(body)
        if path == "/api/ping":
            return self.send_json(200, {"pong": True, "t": time.time()})
        if path == "/api/guestbook":
            return self.send_json(200, {"entries": HUB.guestbook_list()})
        if path == "/api/scores":
            return self.send_json(200, {"scores": HUB.scores()})
        if path == "/api/paint":
            return self.send_json(200, {"items": HUB.paint_list()})
        if path == "/api/diary":
            return self.send_json(200, HUB.diary())
        if path == "/api/atlas":
            return self.send_json(200, {"countries": HUB.atlas()})
        if path == "/api/polls":
            return self.send_json(200, {"polls": HUB.polls(self.client_ip())})
        if path == "/api/history":
            with HUB.lock:
                hist = list(HUB.history)
            return self.send_json(200, {"history": hist})
        if path.startswith("/api/"):
            return self.send_json(404, {"error": "not found"})
        if DEV:
            return self.static(path)
        self.send_json(404, {"error": "not found"})

    # страница сверяет часы по заголовку Date (static/js/wow/nettime.js): его ставит send_response
    def do_HEAD(self):
        self.send_response(200)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        path = urlparse(self.path).path
        ip = self.client_ip()
        data = self.read_json()
        if path == "/api/action":
            code, obj = HUB.action(ip, str(data.get("type", "")))
            return self.send_json(code, obj)
        if path == "/api/hello":
            code, obj = HUB.action(ip, "visit")
            if code == 200:
                HUB.atlas_add(self.country())
            with HUB.lock:
                nick, visits = HUB.nick(ip), HUB.state["counters"]["visits"]
            return self.send_json(200, {"nick": nick, "visits": visits, "counted": code == 200})
        if path == "/api/score":
            code, obj = HUB.score_add(ip, str(data.get("game", "")), data.get("score"))
            return self.send_json(code, obj)
        if path == "/api/poll":
            code, obj = HUB.poll_vote(ip, str(data.get("poll", "")), data.get("option"))
            return self.send_json(code, obj)
        if path == "/api/cursor":
            HUB.cursor(ip, self.country(), data.get("x"), data.get("y"))
            self.send_response(204)
            self.send_header("Content-Length", "0")
            return self.end_headers()
        if path == "/api/paint":
            code, obj = HUB.paint_add(ip, data.get("title"), data.get("data"))
            return self.send_json(code, obj)
        if path == "/api/guestbook":
            if data.get("website"):          # ловушка для ботов
                return self.send_json(200, {"ok": True})
            code, obj = HUB.guestbook_add(ip, data.get("name"), data.get("text"))
            return self.send_json(code, obj)
        self.send_json(404, {"error": "not found"})

    def do_DELETE(self):
        path = urlparse(self.path).path
        m = re.fullmatch(r"/api/(guestbook|paint)/(\d+)", path)
        token = self.headers.get("X-Admin-Token", "")
        if not m:
            return self.send_json(404, {"error": "not found"})
        if not ADMIN_TOKEN or not hmac.compare_digest(token, ADMIN_TOKEN):
            return self.send_json(403, {"error": "forbidden"})
        kind, item_id = m.group(1), int(m.group(2))
        code, obj = HUB.guestbook_delete(item_id) if kind == "guestbook" else HUB.paint_delete(item_id)
        self.send_json(code, obj)

    def stream(self):
        ip = self.client_ip()
        with HUB.lock:
            if sum(HUB.streams.values()) >= MAX_STREAMS or HUB.streams.get(ip, 0) >= 6:
                busy = True
            else:
                busy = False
                HUB.streams[ip] = HUB.streams.get(ip, 0) + 1
                HUB.countries[ip] = self.country()
                HUB.version += 1
        if busy:
            return self.send_json(503, {"error": "busy"})
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()
            self.wfile.write(b"retry: 3000\n\n")
            last = -1
            while True:
                with HUB.cond:
                    HUB.cond.wait_for(lambda: HUB.version != last, timeout=15)
                    ver = HUB.version
                if ver == last:
                    self.wfile.write(b": ping\n\n")
                else:
                    blob = HUB.snapshot()
                    last = ver
                    self.wfile.write(b"data: " + blob + b"\n\n")
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, TimeoutError, OSError):
            pass
        finally:
            with HUB.lock:
                n = HUB.streams.get(ip, 1) - 1
                if n <= 0:
                    HUB.streams.pop(ip, None)
                    HUB.countries.pop(ip, None)
                else:
                    HUB.streams[ip] = n
                HUB.version += 1
                HUB.cond.notify_all()

    def cursor_stream(self):
        ip = self.client_ip()
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()
            self.wfile.write(b"retry: 3000\n\n")
            last_ver, last_send = -1, 0.0
            while True:
                with HUB.cur_cond:
                    HUB.cur_cond.wait_for(lambda: HUB.cur_ver != last_ver, timeout=5)
                gap = 0.12 - (time.time() - last_send)
                if gap > 0:
                    time.sleep(gap)          # не чаще ~8 раз в секунду
                last_ver = HUB.cur_ver
                self.wfile.write(b"data: " + json.dumps(HUB.cursor_list(ip), ensure_ascii=False).encode() + b"\n\n")
                self.wfile.flush()
                last_send = time.time()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, TimeoutError, OSError):
            pass

    def static(self, path):
        rel = unquote(path).lstrip("/") or "index.html"
        full = os.path.realpath(os.path.join(STATIC_DIR, rel))
        if os.path.isdir(full):
            full = os.path.join(full, "index.html")
        if os.path.commonpath([full, STATIC_DIR]) != STATIC_DIR or not os.path.isfile(full):
            return self.send_json(404, {"error": "not found"})
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        with open(full, "rb") as f:
            body = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def weather_loop():
    while True:
        HUB.fetch_weather()
        time.sleep(900)


def background():
    n = 0
    while True:
        time.sleep(TICK)
        try:
            HUB.tick()
            n += 1
            if n % 3 == 0:
                HUB.save_if_dirty()
        except Exception as e:  # не даём фоновому потоку умереть
            sys.stderr.write(f"tick error: {e!r}\n")


def main():
    global HUB, DEV
    ap = argparse.ArgumentParser(description="ЖелезоOS backend")
    ap.add_argument("--dev", action="store_true", help="раздавать static/ самому (для локальной разработки)")
    ap.add_argument("--host", default=HOST)
    ap.add_argument("--port", type=int, default=PORT)
    args = ap.parse_args()
    DEV = args.dev
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    HUB = Hub()
    threading.Thread(target=background, daemon=True).start()
    threading.Thread(target=weather_loop, daemon=True).start()
    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    srv.daemon_threads = True
    mode = "dev (static + api)" if DEV else "api"
    print(f"ЖелезоOS: http://{args.host}:{args.port}  [{mode}]  data={os.path.realpath(DATA_DIR)}", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        HUB.save_if_dirty()


if __name__ == "__main__":
    main()
