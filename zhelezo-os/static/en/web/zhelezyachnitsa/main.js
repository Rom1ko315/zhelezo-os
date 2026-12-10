(function(){
  var quips = [
    "Nya! More cores, more problems.",
    "I'm not greedy. I just need another 64 GB of RAM.",
    "Hands off! My fans spin up when I'm embarrassed!",
    "Senpai, you updated the BIOS? ...So how is it now? A brick?",
    "I have three monitors. What for? So I can use one to watch the second one heat up.",
    "RGB lighting adds +30% FPS. It's science.",
    "I said \"just one more bolt\", and now it's five in the morning.",
    "Rule number one: if it works, don't touch it. I know this. I never follow it.",
    "Thermal paste is like sauce. There's no such thing as too much. (There is.)",
    "Did somebody say \"just reinstall Windows\"? Please escort them out of the room.",
    "My PC is as loud as a small airplane. But hey, it takes off!"
  ];
  var verdicts = [
    "The oracle says: no. Everything works as it is. Don't touch it.",
    "The oracle says: yes! But make a restore point first. Not that you will.",
    "The oracle says: wait a week. Let other people be the guinea pigs.",
    "The oracle says: update! You may have to roll it back afterwards, though. Possibly twice.",
    "The oracle is on vacation. Please leave a message after the blue screen."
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
