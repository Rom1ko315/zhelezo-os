(function(){
  var quips = [
    "Ня! Сколько ядер — столько и проблем.",
    "Я не жадная, просто мне нужно ещё 64 ГБ оперативки.",
    "Не трогай меня, у меня кулеры шумят от смущения!",
    "Сенпай, ты обновил BIOS? ...И как оно теперь? Кирпич?",
    "У меня три монитора. Для чего? Чтобы на одном из них смотреть, как греется второй.",
    "RGB-подсветка добавляет +30% FPS. Это наука.",
    "Я сказала «ещё один болтик», и вот уже пять утра.",
    "Главное правило: если работает — не трогай. Я это знаю. Я никогда не следую.",
    "Термопаста — это как соус. Слишком много не бывает. (Бывает.)",
    "Кто-то сказал «просто переустанови винду»? Выведите его из комнаты.",
    "Мой ПК шумит как маленький самолёт. Зато взлетает!"
  ];
  var verdicts = [
    "Оракул говорит: нет. Всё и так работает. Не трогай.",
    "Оракул говорит: да! Но сначала сделай точку восстановления. Хотя ты не сделаешь.",
    "Оракул говорит: подожди неделю, пусть другие побудут подопытными.",
    "Оракул говорит: обнови! Но, возможно, потом придётся откатывать. Возможно, дважды.",
    "Оракул в отпуске. Оставьте сообщение после синего экрана."
  ];
  var bubble = document.getElementById("bubble");
  var avatar = document.getElementById("avatar");
  var mouth = document.getElementById("mouth");
  var last = -1;
  function pick(arr){ var i; do{ i = Math.floor(Math.random()*arr.length); } while(i===last && arr.length>1); last = i; return arr[i]; }
  function talk(){
    bubble.textContent = pick(quips);
    mouth.setAttribute("d","M108 150 Q120 168 132 150 Q120 156 108 150Z");
    setTimeout(function(){ mouth.setAttribute("d","M110 152 Q120 162 130 152"); }, 900);
  }
  avatar.addEventListener("click", talk);
  avatar.addEventListener("keydown", function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); talk(); } });
  document.getElementById("verdictBtn").addEventListener("click", function(){
    document.getElementById("verdict").textContent = pick(verdicts);
  });

  // sakura petals — a single ambient effect
  if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    for(var i=0;i<16;i++){
      var p = document.createElement("div");
      p.className = "petal";
      p.style.left = (Math.random()*100)+"vw";
      p.style.setProperty("--dx", (Math.random()*160-80)+"px");
      p.style.animationDuration = (9+Math.random()*9)+"s";
      p.style.animationDelay = (-Math.random()*14)+"s";
      document.body.appendChild(p);
    }
  }
})();
