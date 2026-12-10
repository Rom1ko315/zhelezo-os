#!/usr/bin/env python3
"""Переключает существующий сайт nginx на ЖелезоOS: меняет root и подключает snippet.
Строки certbot (сертификаты, редиректы) не трогает."""
import re
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    text = f.read()

if "snippets/zhelezo-os.conf" in text:
    print("   конфиг уже переключён на ЖелезоOS — пропускаю")
    sys.exit(0)

new, n = re.subn(r"(?m)^(\s*)root\s+[^;]+;",
                 r"\1root /opt/zhelezo-os/static;\n\1include snippets/zhelezo-os.conf;", text)
if n == 0:
    sys.exit("   в конфиге не нашлось строки root — правлю вручную")

with open(path, "w", encoding="utf-8") as f:
    f.write(new)
print(f"   переключено server-блоков: {n}")
