const socket=io();
const $=id=>document.getElementById(id);
let myId=null,roomCode=null,players=[],micOn=false,localStream=null,gameState=null;
const canvas=$("world"),ctx=canvas.getContext("2d"),peers=new Map();
const keys={left:false,right:false,jump:false};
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
  $("roundInfo").textContent="RUNDA "+s.round;
  $("timer").textContent=s.phase==="playing"?s.timeLeft+" s":s.phase==="results"?"WYNIKI":"START";
  const sorted=[...players].sort((a,b)=>b.score-a.score);
  $("scoreboard").innerHTML="<b>🏆 TABLICA WYNIKÓW</b><br>"+sorted.slice(0,8).map((p,i)=>(i+1)+". "+escapeHtml(p.name)+" — "+p.score+" pkt"+(p.alive?"":" 💀")).join("<br>");
  if(micOn)for(const p of players)if(p.id!==myId&&!peers.has(p.id))makePeer(p.id,true);
});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
window.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight"," ","KeyA","KeyD"].includes(e.code))e.preventDefault();if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=true;if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=true;if(e.code==="Space")keys.jump=true;});
window.addEventListener("keyup",e=>{if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=false;if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=false;if(e.code==="Space")keys.jump=false;});
setInterval(()=>{if(myId)socket.emit("input",keys);},33);
function roundRect(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function drawCity(){
  const sky=ctx.createLinearGradient(0,0,0,900);sky.addColorStop(0,"#65c6e8");sky.addColorStop(1,"#e3f4cf");ctx.fillStyle=sky;ctx.fillRect(0,0,1600,900);
  // distant skyline
  for(let i=0;i<13;i++){let x=i*135-20,h=130+(i*71)%180;roundRect(x,610-h,105,h,8,"#6b8da4");for(let wy=0;wy<4;wy++)for(let wx=0;wx<3;wx++)roundRect(x+15+wx*28,630-h+wy*34,12,17,3,"#ffe49a");}
  // city floor and dangerous gaps
  ctx.fillStyle="#263b4d";ctx.fillRect(0,790,1600,110);
  ctx.fillStyle="#172536";for(const x of [250,630,1020])ctx.fillRect(x,790,120,110);
  // buildings below platform tops
  const buildings=[{x:170,y:650,w:210,h:140,c:"#d77d59"},{x:470,y:565,w:220,h:225,c:"#8d78c8"},{x:820,y:650,w:220,h:140,c:"#e3ad52"},{x:1120,y:540,w:240,h:250,c:"#4d9d9a"},{x:1390,y:670,w:150,h:120,c:"#d66d91"}];
  for(const b of buildings){roundRect(b.x,b.y,b.w,b.h,10,b.c);ctx.fillStyle="#263b4d";for(let x=b.x+20;x<b.x+b.w-15;x+=45)for(let y=b.y+35;y<b.y+b.h-15;y+=48)roundRect(x,y,23,27,4,"#ffe3a1");}
  // raised ledges
  roundRect(650,430,180,22,8,"#f1cb63");roundRect(1010,390,190,22,8,"#f1cb63");
  // shared platform edges
  for(const p of gameState?.platforms||[]){roundRect(p.x,p.y,p.w,12,6,p.type==="ground"?"#9bd56d":"#f5d477");}
  // goofy billboards
  roundRect(35,505,180,75,12,"#fff1c8");ctx.fillStyle="#26384a";ctx.font="900 22px Nunito";ctx.fillText("SKILL ISSUE",48,535);ctx.font="bold 14px Nunito";ctx.fillText("TU SIĘ SPADA",55,560);
  roundRect(1300,300,230,65,12,"#26384a");ctx.fillStyle="#ffe08a";ctx.font="900 20px Nunito";ctx.fillText("BRAINROT CITY",1320,340);
}
function drawBoss(){
  const x=800+Math.sin(Date.now()/720)*430,y=720;
  ctx.save();ctx.translate(x,y);ctx.rotate(Date.now()/250);
  ctx.fillStyle="#e95c49";ctx.beginPath();ctx.arc(0,0,38,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#ffe08a";ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-52,0);ctx.lineTo(52,0);ctx.moveTo(0,-52);ctx.lineTo(0,52);ctx.stroke();
  ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(-12,-7,7,0,7);ctx.arc(12,-7,7,0,7);ctx.fill();
  ctx.fillStyle="#26384a";ctx.font="900 14px Nunito";ctx.textAlign="center";ctx.fillText("GIGA KRET",0,61);ctx.restore();
}
function drawToken(t){if(t.taken)return;ctx.save();ctx.translate(t.x,t.y+Math.sin(Date.now()/180+t.id)*5);ctx.fillStyle="#ffcf42";ctx.beginPath();ctx.arc(0,0,13,0,7);ctx.fill();ctx.strokeStyle="#fff3a8";ctx.lineWidth=4;ctx.stroke();ctx.fillStyle="#7a4b18";ctx.font="900 13px Nunito";ctx.textAlign="center";ctx.fillText("B",0,5);ctx.restore();}
function drawPlayer(p){
  ctx.save();ctx.translate(p.x,p.y-25);ctx.rotate(Math.max(-.4,Math.min(.4,p.vx*.035)));
  ctx.fillStyle="#20334455";ctx.beginPath();ctx.ellipse(0,53,26,8,0,0,7);ctx.fill();
  ctx.strokeStyle="#26384a";ctx.lineWidth=11;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-9,22);ctx.lineTo(-14,45);ctx.moveTo(9,22);ctx.lineTo(15,45);ctx.stroke();
  ctx.fillStyle=p.color;ctx.beginPath();ctx.ellipse(0,0,25,31,0,0,7);ctx.fill();
  // original silly brainrot-inspired face
  ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(-9,-9,6,0,7);ctx.arc(9,-9,6,0,7);ctx.fill();
  ctx.fillStyle="#26384a";ctx.beginPath();ctx.arc(-8,-8,2.5,0,7);ctx.arc(10,-8,2.5,0,7);ctx.fill();
  ctx.strokeStyle="#26384a";ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,6,9,.2,2.9);ctx.stroke();
  ctx.restore();
  ctx.textAlign="center";ctx.font="900 18px Nunito";ctx.lineWidth=4;ctx.strokeStyle="#26384a";ctx.strokeText(p.name,p.x,p.y-82);ctx.fillStyle="#fff";ctx.fillText(p.name,p.x,p.y-82);
  if(p.id===myId){ctx.fillStyle="#fff1a3";ctx.font="900 13px Nunito";ctx.fillText("TY",p.x,p.y-101);}
  if(!p.alive){ctx.fillStyle="#fff";ctx.font="900 24px Nunito";ctx.fillText("💀",p.x,p.y-48);}
}
function draw(){
  ctx.clearRect(0,0,1600,900);drawCity();drawBoss();
  for(const t of gameState?.pickups||[])drawToken(t);
  for(const p of players)drawPlayer(p);
  if(gameState?.phase==="results"){ctx.fillStyle="#111c";ctx.fillRect(0,0,1600,900);ctx.textAlign="center";ctx.fillStyle="#ffe08a";ctx.font="900 64px Nunito";ctx.fillText(gameState.winner?gameState.winner.name+" WYGRYWA!":"KONIEC RUNDY",800,410);ctx.fillStyle="#fff";ctx.font="900 28px Nunito";ctx.fillText("Następna runda za chwilę...",800,465);}
  requestAnimationFrame(draw);
}
draw();

// WebRTC mesh voice. A TURN server is recommended for reliable connections across networks.
async function makePeer(id,initiator){
  if(peers.has(id))return;
  const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});peers.set(id,pc);
  if(localStream)localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));
  pc.ontrack=e=>{let audio=document.getElementById("audio-"+id);if(!audio){audio=document.createElement("audio");audio.id="audio-"+id;audio.autoplay=true;document.body.appendChild(audio);}audio.srcObject=e.streams[0];};
  pc.onicecandidate=e=>{if(e.candidate)socket.emit("voice-signal",{to:id,candidate:e.candidate});};
  pc.onconnectionstatechange=()=>{if(["failed","closed","disconnected"].includes(pc.connectionState)){pc.close();peers.delete(id);}};
  if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);socket.emit("voice-signal",{to:id,description:pc.localDescription});}
}
socket.on("voice-signal",async({from,description,candidate})=>{
  if(!micOn)return;if(!peers.has(from))await makePeer(from,false);const pc=peers.get(from);
  try{if(description){await pc.setRemoteDescription(description);if(description.type==="offer"){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("voice-signal",{to:from,description:pc.localDescription});}}if(candidate)await pc.addIceCandidate(candidate);}catch(err){console.warn("Voice connection:",err);}
});
$("mic").onclick=async()=>{
  if(micOn){localStream?.getTracks().forEach(t=>t.stop());localStream=null;micOn=false;for(const pc of peers.values())pc.close();peers.clear();$("mic").textContent="🎙 Włącz mikrofon";notice("Mikrofon wyłączony.");return;}
  try{localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});micOn=true;$("mic").textContent="🔴 Wyłącz mikrofon";for(const p of players)if(p.id!==myId)await makePeer(p.id,true);notice("Mikrofon działa. Słychać waszą ekipę!");}
  catch(e){notice("Nie udało się uzyskać dostępu do mikrofonu. Sprawdź uprawnienia przeglądarki.");}
};
