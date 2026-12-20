const socket=io();
const $=id=>document.getElementById(id);
let myId=null,roomCode=null,players=[],pickups=[],hazards=[],boss=null,mapData=null,remi=null,eventText="",roundNo=0,micOn=false,localStream=null;
const canvas=$("world"),ctx=canvas.getContext("2d");
let chosenSkin="jungle";
const skinSelect=$("skin");if(skinSelect){chosenSkin=skinSelect.value;skinSelect.addEventListener("change",()=>{chosenSkin=skinSelect.value;drawSkinPreview();});}
function drawSkinPreview(){const c=$("skinPreview");if(!c)return;const x=c.getContext("2d");x.clearRect(0,0,c.width,c.height);x.fillStyle=skinSelect.options[skinSelect.selectedIndex].dataset.color;x.beginPath();x.arc(45,42,24,0,Math.PI*2);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(37,36,4,0,7);x.arc(53,36,4,0,7);x.fill();x.fillStyle="#17263b";x.beginPath();x.arc(38,36,2,0,7);x.arc(54,36,2,0,7);x.fill();}
drawSkinPreview();
const peers=new Map(),keys={left:false,right:false,jump:false,use:false};
$("join").onclick=()=>{
  $("error").textContent="";
  socket.emit("join",{name:$("name").value,roomCode:$("room").value.trim(),skin:chosenSkin},res=>{
    if(res.error){$("error").textContent=res.error;return;}
    myId=res.id;roomCode=res.code;$("roomLabel").textContent=" • EKIPA "+roomCode;
    $("lobby").hidden=true;$("game").hidden=false;
  });
};
$("copy").onclick=()=>navigator.clipboard.writeText(roomCode).then(()=>$("copy").textContent="SKOPIOWANO!");
function notice(s){const el=document.createElement("div");el.textContent="• "+s;$("feed").prepend(el);setTimeout(()=>el.remove(),4500);}
socket.on("notice",notice);
socket.on("state",s=>{
  players=s.players;pickups=s.pickups||[];hazards=s.hazards||[];boss=s.boss||null;mapData=s.map||null;remi=s.remi||null;eventText=s.event||"";roundNo=s.round||0;
  $("players").textContent=players.filter(p=>p.alive).length+" żyje / "+players.length;
  $("event").textContent=eventText||"Cisza przed kolejną katastrofą…";
  const me=players.find(p=>p.id===myId);
  $("status").textContent=me?(me.alive?"GADŻET: "+(me.gadget||"BRAK")+" — E, aby użyć  •  BRAINROTY: "+(me.brainrots||0)+"  •  WYNIK: "+me.score:"💀 SKILL ISSUE — odpadłeś!"): "";
  if(micOn)for(const p of players)if(p.id!==myId&&!peers.has(p.id))makePeer(p.id,true);
});
window.addEventListener("keydown",e=>{
  if(["ArrowLeft","ArrowRight"," ","KeyA","KeyD","KeyE"].includes(e.code))e.preventDefault();
  if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=true;
  if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=true;
  if(e.code==="Space")keys.jump=true;
  if(e.code==="KeyE")keys.use=true;
});
window.addEventListener("keyup",e=>{
  if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=false;
  if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=false;
  if(e.code==="Space")keys.jump=false;
  if(e.code==="KeyE")keys.use=false;
});
setInterval(()=>{if(myId)socket.emit("input",keys);},33);
function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function draw(){
  ctx.clearRect(0,0,1600,900);
  const sky=ctx.createLinearGradient(0,0,0,900);sky.addColorStop(0,"#77d6e5");sky.addColorStop(1,"#d4f4dc");ctx.fillStyle=sky;ctx.fillRect(0,0,1600,900);
  for(let i=0;i<7;i++){let x=(i*263+((Date.now()/80)%1900))%1750-80,y=100+(i%3)*95;ctx.fillStyle="#ffffff99";ctx.beginPath();ctx.arc(x,y,35,0,7);ctx.arc(x+35,y-12,45,0,7);ctx.arc(x+75,y,32,0,7);ctx.fill();}
  // Duża wyspa zmieniająca układ co rundę.
  const md=mapData||{name:"DŻUNGLA XXL",left:55,right:1545,floor:700,platforms:[]},fl=md.floor||700;
  ctx.fillStyle="#5b9c62";ctx.beginPath();ctx.moveTo(md.left,fl);ctx.quadraticCurveTo(800,fl-55,md.right,fl);ctx.lineTo(md.right-120,fl+115);ctx.quadraticCurveTo(800,fl+160,md.left+120,fl+115);ctx.closePath();ctx.fill();
  ctx.fillStyle="#a5d86d";ctx.beginPath();ctx.ellipse(800,fl,Math.max(500,(md.right-md.left)/2-25),90,0,0,Math.PI*2);ctx.fill();
  rounded(md.left,fl-35,65,115,22,"#263d4a");rounded(md.right-65,fl-35,65,115,22,"#263d4a");
  // Platformy, ruiny i pnie — każdy wariant ma inny układ.
  for(const q of (md.platforms||[])){rounded(q.x-q.w/2,q.y,q.w,24,10,"#75472d");rounded(q.x-q.w/2+8,q.y+5,q.w-16,8,5,"#b77b45");}
  for(const x of [520,1080]){ctx.save();ctx.translate(x,fl-60);ctx.rotate(Math.sin(Date.now()/240+x)*.06);rounded(-48,-54,96,72,12,"#a85e32");rounded(-37,-44,74,52,7,"#d58a48");ctx.strokeStyle="#704023";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-40,-20);ctx.lineTo(40,-20);ctx.stroke();ctx.restore();}
  ctx.textAlign="center";ctx.font="900 19px Nunito";ctx.fillStyle="#fff";ctx.lineWidth=4;ctx.strokeStyle="#28513b";ctx.strokeText(md.name||"DŻUNGLA XXL",800,80);ctx.fillText(md.name||"DŻUNGLA XXL",800,80);
  // Ruchoma miotła
  if(hazards.length){const h=hazards[0],hx=h.x+Math.cos(h.phase||0)*390;ctx.save();ctx.translate(hx,650);ctx.rotate((h.phase||0)*2);ctx.fillStyle="#5b3826";ctx.fillRect(-8,-62,16,115);ctx.fillStyle="#e8b94f";ctx.beginPath();ctx.moveTo(-8,30);ctx.lineTo(-38,72);ctx.lineTo(38,72);ctx.lineTo(8,30);ctx.fill();ctx.restore();}
  // BIG BEN — ogromny, kreskówkowy goryl-boss.
  if(boss){
    const bx=boss.x,by=boss.y+Math.sin((boss.phase||0)*2)*5;
    ctx.save();ctx.translate(bx,by);
    // cień i aura
    ctx.fillStyle="#14202c55";ctx.beginPath();ctx.ellipse(0,82,82,18,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#ffcc4d33";ctx.beginPath();ctx.arc(0,0,105,0,Math.PI*2);ctx.fill();
    // nogi i masywne łapy
    ctx.strokeStyle="#171923";ctx.lineWidth=28;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-35,35);ctx.lineTo(-48,75);ctx.moveTo(35,35);ctx.lineTo(48,75);ctx.stroke();
    ctx.fillStyle="#171923";ctx.beginPath();ctx.ellipse(-54,78,27,15,0,0,Math.PI*2);ctx.ellipse(54,78,27,15,0,0,Math.PI*2);ctx.fill();
    // tułów i ręce
    ctx.fillStyle="#11131b";ctx.beginPath();ctx.ellipse(0,0,66,78,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#11131b";ctx.lineWidth=29;ctx.beginPath();ctx.moveTo(-48,-24);ctx.lineTo(-83,25+Math.sin(Date.now()/130)*10);ctx.moveTo(48,-24);ctx.lineTo(83,25-Math.sin(Date.now()/130)*10);ctx.stroke();
    ctx.fillStyle="#252a35";ctx.beginPath();ctx.ellipse(0,-54,58,50,0,0,Math.PI*2);ctx.fill();
    // pysk, oczy
    ctx.fillStyle="#9b735e";ctx.beginPath();ctx.ellipse(0,-38,35,25,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(-19,-64,9,0,Math.PI*2);ctx.arc(19,-64,9,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f33";ctx.beginPath();ctx.arc(-17,-64,4,0,Math.PI*2);ctx.arc(21,-64,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#15151b";ctx.beginPath();ctx.ellipse(0,-43,9,6,0,0,Math.PI*2);ctx.fill();
    // złota korona z zegarem Big Ben
    ctx.fillStyle="#ffcc4d";ctx.beginPath();ctx.moveTo(-37,-96);ctx.lineTo(-30,-125);ctx.lineTo(-8,-108);ctx.lineTo(0,-137);ctx.lineTo(10,-108);ctx.lineTo(32,-125);ctx.lineTo(38,-96);ctx.closePath();ctx.fill();
    ctx.fillStyle="#fff0a8";ctx.beginPath();ctx.arc(0,-93,15,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#6a4b16";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-93);ctx.lineTo(0,-103);ctx.moveTo(0,-93);ctx.lineTo(8,-88);ctx.stroke();
    ctx.restore();
    ctx.textAlign="center";ctx.font="900 22px Nunito";ctx.lineWidth=5;ctx.strokeStyle="#171923";ctx.strokeText("CZARNA MAŁPA: BIG BEN",bx,by-153);ctx.fillStyle="#ffe28a";ctx.fillText("CZARNA MAŁPA: BIG BEN",bx,by-153);
    ctx.font="bold 13px Nunito";ctx.fillStyle="#fff";ctx.fillText(Date.now()<(boss.slamUntil||0)?"FALA UDERZENIOWA! SKACZ!":"SZARŻA + ATAK OBSZAROWY",bx,by+112);
  }
  // REMI — rycerz ogórka, walczy o dobro bezrobocia.
  if(remi){ctx.save();ctx.translate(remi.x,remi.y+Math.sin(remi.phase||0)*3);
    ctx.fillStyle="#315b35";ctx.beginPath();ctx.ellipse(0,-5,25,30,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f1c49b";ctx.beginPath();ctx.arc(0,-42,21,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#24212a";ctx.beginPath();ctx.arc(-7,-46,3,0,7);ctx.arc(7,-46,3,0,7);ctx.fill();
    ctx.strokeStyle="#2f8f3d";ctx.lineWidth=13;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(18,-18);ctx.lineTo(43,-48);ctx.stroke();
    ctx.fillStyle="#65c94b";ctx.beginPath();ctx.ellipse(52,-59,10,27,-.55,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#b4ef76";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(42,-75);ctx.lineTo(62,-43);ctx.stroke();
    ctx.restore();ctx.textAlign="center";ctx.font="900 20px Nunito";ctx.lineWidth=4;ctx.strokeStyle="#1d4b28";ctx.strokeText("REMI 🥒",remi.x,remi.y-83);ctx.fillStyle="#d9ff9d";ctx.fillText("REMI 🥒",remi.x,remi.y-83);
    ctx.font="bold 12px Nunito";ctx.strokeText("DOBRO BEZROBOCIA",remi.x,remi.y-66);ctx.fillText("DOBRO BEZROBOCIA",remi.x,remi.y-66);
  }
  // Gadżety z własnymi, kolorowymi ikonami.
  for(const item of pickups){ctx.save();ctx.translate(item.x,item.y+Math.sin(Date.now()/180)*7);
    const colors={DASH:["#fff17a","#ff9f1c"],SPRING:["#a8ffd4","#16b879"],SHIELD:["#bce8ff","#438bff"],BRAINROT:["#ffc0ec","#e64eaa"]},pal=colors[item.type]||colors.DASH;
    const grad=ctx.createRadialGradient(-7,-9,3,0,0,28);grad.addColorStop(0,pal[0]);grad.addColorStop(1,pal[1]);ctx.shadowColor=pal[1];ctx.shadowBlur=18;ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,25,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle="#183047";ctx.strokeStyle="#183047";ctx.lineWidth=5;ctx.lineCap="round";ctx.lineJoin="round";
    if(item.type==="DASH"){ctx.beginPath();ctx.moveTo(3,-16);ctx.lineTo(-9,2);ctx.lineTo(0,2);ctx.lineTo(-4,16);ctx.lineTo(12,-5);ctx.lineTo(3,-5);ctx.closePath();ctx.fill();}
    else if(item.type==="SPRING"){ctx.beginPath();ctx.moveTo(-12,10);ctx.lineTo(12,10);ctx.lineTo(-10,3);ctx.lineTo(10,-4);ctx.lineTo(-10,-11);ctx.lineTo(10,-16);ctx.stroke();}
    else if(item.type==="SHIELD"){ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(14,-10);ctx.lineTo(11,7);ctx.lineTo(0,17);ctx.lineTo(-11,7);ctx.lineTo(-14,-10);ctx.closePath();ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-6,0);ctx.lineTo(-1,6);ctx.lineTo(7,-6);ctx.stroke();}
    else{ctx.font="bold 21px Nunito";ctx.textAlign="center";ctx.fillText("B",0,8);}
    ctx.font="900 10px Nunito";ctx.textAlign="center";ctx.fillStyle="#fff";ctx.lineWidth=3;ctx.strokeStyle="#183047";ctx.strokeText(item.type==="BRAINROT"?"BRAINROT":item.type,0,39);ctx.fillText(item.type==="BRAINROT"?"BRAINROT":item.type,0,39);ctx.restore();}
  ctx.fillStyle="#29435a";ctx.font="bold 25px Nunito";ctx.textAlign="center";ctx.fillText("DZIECI Z BUSZU: PRZETRWAJ NA WYSPIE",800,555);
  for(const p of players){
    if(!p.alive){ctx.textAlign="center";ctx.font="bold 19px Nunito";ctx.fillStyle="#293a48";ctx.fillText("☠ "+p.name,p.x,Math.max(40,Math.min(850,p.y-20)));continue;}
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.max(-.35,Math.min(.35,p.vx*.035)));
    ctx.fillStyle="#25434a44";ctx.beginPath();ctx.ellipse(0,27,27,9,0,0,7);ctx.fill();
    ctx.strokeStyle="#26384a";ctx.lineWidth=12;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-9,12);ctx.lineTo(-14,28);ctx.moveTo(9,12);ctx.lineTo(15,28);ctx.stroke();
    ctx.fillStyle=p.color;ctx.beginPath();ctx.ellipse(0,-5,24,30,0,0,7);ctx.fill();
    if(p.skin==="royal"){ctx.fillStyle="#ffe16b";ctx.beginPath();ctx.moveTo(-17,-28);ctx.lineTo(-12,-43);ctx.lineTo(0,-33);ctx.lineTo(12,-43);ctx.lineTo(17,-28);ctx.closePath();ctx.fill();}
    else if(p.skin==="ice"){ctx.strokeStyle="#e9fbff";ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,-5,29,0,Math.PI*2);ctx.stroke();}
    else if(p.skin==="lava"){ctx.fillStyle="#ffcf55";ctx.beginPath();ctx.arc(0,-30,6,0,7);ctx.fill();}
    else if(p.skin==="banana"){ctx.fillStyle="#fff09a";ctx.beginPath();ctx.arc(-17,-9,4,0,7);ctx.arc(17,-9,4,0,7);ctx.fill();}
    else if(p.skin==="shadow"){ctx.fillStyle="#a5a9bd";ctx.beginPath();ctx.arc(-8,-13,5,0,7);ctx.arc(8,-13,5,0,7);ctx.fill();}
    ctx.strokeStyle=p.color;ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-18,-10);ctx.lineTo(-33,-23+Math.sin(Date.now()/120+p.x)*7);ctx.moveTo(18,-10);ctx.lineTo(33,-23-Math.sin(Date.now()/120+p.x)*7);ctx.stroke();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(-8,-13,5,0,7);ctx.arc(8,-13,5,0,7);ctx.fill();
    ctx.fillStyle="#243344";ctx.beginPath();ctx.arc(-7,-12,2,0,7);ctx.arc(9,-12,2,0,7);ctx.fill();
    ctx.strokeStyle="#243344";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-2,7,.2,2.9);ctx.stroke();ctx.restore();
    ctx.font="bold 20px Nunito";ctx.textAlign="center";ctx.lineWidth=4;ctx.strokeStyle="#24404e";ctx.strokeText(p.name,p.x,p.y-48);ctx.fillStyle="#fff";ctx.fillText(p.name,p.x,p.y-48);
    if(p.id===myId){ctx.fillStyle="#fff2a8";ctx.font="bold 14px Nunito";ctx.fillText("TY",p.x,p.y-67);}
    if(p.gadget){ctx.font="bold 13px Nunito";ctx.fillStyle="#17263b";ctx.fillText("✦ "+p.gadget,p.x,p.y+48);}
  }
  ctx.textAlign="left";requestAnimationFrame(draw);
}
draw();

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
