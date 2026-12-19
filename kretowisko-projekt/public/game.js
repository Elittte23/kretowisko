const socket=io();
const $=id=>document.getElementById(id);
let myId=null,roomCode=null,players=[],micOn=false,localStream=null,gameState=null;\nconst gadgetLabels={coconut:"🥥 Kokos",spring:"🎋 Bambusowe sprężyny",shield:"🍃 Tarcza z liścia",banana:"🍌 Skórka z banana"};
const canvas=$("world"),ctx=canvas.getContext("2d"),peers=new Map();
const keys={left:false,right:false,jump:false,use:false};
$("join").onclick=()=>{
  $("error").textContent="";
  socket.emit("join",{name:$("name").value,roomCode:$("room").value.trim()},res=>{
    if(res.error){$("error").textContent=res.error;return;}
    myId=res.id;roomCode=res.code;$("roomLabel").textContent=" • POKÓJ "+roomCode;
    $("lobby").hidden=true;$("game").hidden=false;
  });
};
$("copy").onclick=()=>navigator.clipboard.writeText(roomCode).then(()=>$("copy").textContent="SKOPIOWANO!");
function notice(s){const el=document.createElement("div");el.textContent="• "+s;$("feed").prepend(el);setTimeout(()=>el.remove(),4500);}
socket.on("notice",notice);
socket.on("state",s=>{
  gameState=s;players=s.players;
  $("players").textContent=players.length+" graczy";
  $("event").textContent=s.event||(s.phase==="results"?"KONIEC RUNDY":"Przetrwaj i zbieraj żetony!");
  $("roundInfo").textContent="WYPRAWA "+s.round;\n  const me=players.find(p=>p.id===myId);$("gadgetHud").textContent=me&&me.gadget?"Gadżet: "+gadgetLabels[me.gadget]+" • E = użyj":"Gadżet: brak • zbierz świecący przedmiot";
  $("timer").textContent=s.phase==="playing"?s.timeLeft+" s":s.phase==="results"?"WYNIKI":"START";
  const sorted=[...players].sort((a,b)=>b.score-a.score);
  $("scoreboard").innerHTML="<b>🏆 TABLICA WYNIKÓW</b><br>"+sorted.slice(0,8).map((p,i)=>(i+1)+". "+escapeHtml(p.name)+" — "+p.score+" pkt"+(p.alive?"":" 💀")).join("<br>");
  if(micOn)for(const p of players)if(p.id!==myId&&!peers.has(p.id))makePeer(p.id,true);
});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
window.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight"," ","KeyA","KeyD"].includes(e.code))e.preventDefault();if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=true;if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=true;if(e.code==="Space")keys.jump=true;if(e.code==="KeyE")keys.use=true;});
window.addEventListener("keyup",e=>{if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=false;if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=false;if(e.code==="Space")keys.jump=false;if(e.code==="KeyE")keys.use=false;});
setInterval(()=>{if(myId)socket.emit("input",keys);},33);
function roundRect(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function drawCity(){
 const sky=ctx.createLinearGradient(0,0,0,900);sky.addColorStop(0,"#78d8e7");sky.addColorStop(.55,"#b7e7a0");sky.addColorStop(1,"#e3d68c");ctx.fillStyle=sky;ctx.fillRect(0,0,1600,900);
 // distant jungle canopy
 for(let i=0;i<24;i++){let x=i*75-20,y=145+(i*43)%115;ctx.fillStyle=["#286b43","#37834b","#4b9850"][i%3];ctx.beginPath();ctx.arc(x,y,95,0,7);ctx.fill();}
 // vines
 for(let i=0;i<12;i++){let x=i*145+25;ctx.strokeStyle="#2f7542";ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(x,0);ctx.bezierCurveTo(x-45,100,x+45,150,x+10,230);ctx.stroke();}
 // jungle floor / muddy gaps
 ctx.fillStyle="#67472d";ctx.fillRect(0,790,1600,110);ctx.fillStyle="#273c30";for(const x of [250,630,1020])ctx.fillRect(x,790,120,110);
 // ancient stone ruins and giant tree trunks
 const ruins=[{x:170,y:650,w:210,h:140},{x:470,y:565,w:220,h:225},{x:820,y:650,w:220,h:140},{x:1120,y:540,w:240,h:250},{x:1390,y:670,w:150,h:120}];
 for(let i=0;i<ruins.length;i++){const b=ruins[i];roundRect(b.x,b.y,b.w,b.h,12,["#98764a","#7c7652","#9b8054","#667b50","#9a704b"][i]);ctx.fillStyle="#d4c08a";for(let x=b.x+12;x<b.x+b.w-10;x+=42)roundRect(x,b.y+12,26,10,4,"#d4c08a");}
 // leafy platforms
 for(const p of gameState?.platforms||[]){roundRect(p.x,p.y,p.w,13,7,p.type==="ground"?"#4d9b4e":"#b3c76a");for(let x=p.x+12;x<p.x+p.w-8;x+=28){ctx.fillStyle="#79bd58";ctx.beginPath();ctx.ellipse(x,p.y-2,12,5,-.3,0,7);ctx.fill();}}
 // funny expedition signs
 roundRect(35,505,180,75,12,"#f4e4ae");ctx.fillStyle="#29452d";ctx.font="900 22px Nunito";ctx.fillText("DZIECI Z BUSZU",45,535);ctx.font="bold 14px Nunito";ctx.fillText("NIE KARM KRETA",55,560);
 roundRect(1300,300,230,65,12,"#29452d");ctx.fillStyle="#e4f5a3";ctx.font="900 20px Nunito";ctx.fillText("OBÓZ GIGA LIŚCIA",1315,340);
}function drawBoss(){const x=800+Math.sin(Date.now()/720)*430,y=720;ctx.save();ctx.translate(x,y);ctx.rotate(Date.now()/250);ctx.fillStyle="#6a4930";ctx.beginPath();ctx.arc(0,0,38,0,7);ctx.fill();ctx.strokeStyle="#d7f276";ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-52,0);ctx.lineTo(52,0);ctx.moveTo(0,-52);ctx.lineTo(0,52);ctx.stroke();ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(-12,-7,7,0,7);ctx.arc(12,-7,7,0,7);ctx.fill();ctx.fillStyle="#29452d";ctx.font="900 14px Nunito";ctx.textAlign="center";ctx.fillText("LEŚNY STRAŻNIK",0,61);ctx.restore();}function drawToken(t){if(t.taken)return;const icons={coconut:"🥥",spring:"🎋",shield:"🍃",banana:"🍌"};ctx.save();ctx.translate(t.x,t.y+Math.sin(Date.now()/180+t.id)*5);ctx.fillStyle="#fff4b8";ctx.beginPath();ctx.arc(0,0,22,0,7);ctx.fill();ctx.font="25px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(icons[t.type],0,1);ctx.restore();}
function drawTrap(t){ctx.font="27px sans-serif";ctx.textAlign="center";ctx.fillText("🍌",t.x,t.y-10);}
