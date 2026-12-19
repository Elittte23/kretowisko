const socket=io();
const $=id=>document.getElementById(id);
let myId=null, roomCode=null, players=[], micOn=false, localStream=null;
const canvas=$("world"),ctx=canvas.getContext("2d");
const peers=new Map();
const keys={left:false,right:false,jump:false};
const colors=["#ffca55","#ff7d75","#7ee0c3","#a995ff","#ff9fce","#8ed5ff"];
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
  players=s.players;$("players").textContent=players.length+" graczy";
  $("event").textContent=s.event||"Nie ma katastrofy. Jeszcze.";
  // Establish voice links with every other participant after joining.
  if(micOn) for(const p of players) if(p.id!==myId&&!peers.has(p.id)) makePeer(p.id,true);
});
window.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight"," ","KeyA","KeyD"].includes(e.code))e.preventDefault();if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=true;if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=true;if(e.code==="Space")keys.jump=true;});
window.addEventListener("keyup",e=>{if(e.code==="ArrowLeft"||e.code==="KeyA")keys.left=false;if(e.code==="ArrowRight"||e.code==="KeyD")keys.right=false;if(e.code==="Space")keys.jump=false;});
setInterval(()=>{if(myId)socket.emit("input",keys);},33);

function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function draw(){
  ctx.clearRect(0,0,1600,900);
  const sky=ctx.createLinearGradient(0,0,0,900);sky.addColorStop(0,"#77d6e5");sky.addColorStop(1,"#d4f4dc");ctx.fillStyle=sky;ctx.fillRect(0,0,1600,900);
  // Clouds
  for(let i=0;i<7;i++){let x=(i*263+((Date.now()/80)%1900))%1750-80,y=100+(i%3)*95;ctx.fillStyle="#ffffff99";ctx.beginPath();ctx.arc(x,y,35,0,7);ctx.arc(x+35,y-12,45,0,7);ctx.arc(x+75,y,32,0,7);ctx.fill();}
  // Floating island
  ctx.fillStyle="#5b9c62";ctx.beginPath();ctx.moveTo(80,700);ctx.quadraticCurveTo(800,650,1520,700);ctx.lineTo(1370,815);ctx.quadraticCurveTo(800,865,230,815);ctx.closePath();ctx.fill();
  ctx.fillStyle="#a5d86d";ctx.beginPath();ctx.ellipse(800,700,720,95,0,0,Math.PI*2);ctx.fill();
  // Wobbly obstacles
  for(let i=0;i<5;i++){let x=220+i*285,y=620+Math.sin(Date.now()/350+i)*10;ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(Date.now()/250+i)*.12);rounded(-45,-70,90,75,18,"#e98d52");ctx.restore();}
  // Signs
  ctx.fillStyle="#29435a";ctx.font="bold 25px Nunito";ctx.fillText("NIE SPADNIJ Z WYSPY",610,560);
  for(const p of players){
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.max(-.35,Math.min(.35,p.vx*.035)));
    // shadow
    ctx.fillStyle="#25434a44";ctx.beginPath();ctx.ellipse(0,27,27,9,0,0,7);ctx.fill();
    // legs
    ctx.strokeStyle="#26384a";ctx.lineWidth=12;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-9,12);ctx.lineTo(-14,28);ctx.moveTo(9,12);ctx.lineTo(15,28);ctx.stroke();
    // body
    ctx.fillStyle=p.color;ctx.beginPath();ctx.ellipse(0,-5,24,30,0,0,7);ctx.fill();
    // arms
    ctx.strokeStyle=p.color;ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-18,-10);ctx.lineTo(-33,-23+Math.sin(Date.now()/120+p.x)*7);ctx.moveTo(18,-10);ctx.lineTo(33,-23-Math.sin(Date.now()/120+p.x)*7);ctx.stroke();
    // face
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(-8,-13,5,0,7);ctx.arc(8,-13,5,0,7);ctx.fill();
    ctx.fillStyle="#243344";ctx.beginPath();ctx.arc(-7,-12,2,0,7);ctx.arc(9,-12,2,0,7);ctx.fill();
    ctx.strokeStyle="#243344";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-2,7,.2,2.9);ctx.stroke();
    ctx.restore();
    ctx.font="bold 20px Nunito";ctx.textAlign="center";ctx.lineWidth=4;ctx.strokeStyle="#24404e";ctx.strokeText(p.name,p.x,p.y-48);ctx.fillStyle="#fff";ctx.fillText(p.name,p.x,p.y-48);
    if(p.id===myId){ctx.fillStyle="#fff2a8";ctx.font="bold 14px Nunito";ctx.fillText("TY",p.x,p.y-67);}
  }
  ctx.textAlign="left";
  requestAnimationFrame(draw);
}
draw();

// WebRTC mesh voice. A TURN server is recommended for reliable connections across networks.
async function makePeer(id,initiator){
  if(peers.has(id))return;
  const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
  peers.set(id,pc);
  if(localStream)localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));
  pc.ontrack=e=>{let audio=document.getElementById("audio-"+id);if(!audio){audio=document.createElement("audio");audio.id="audio-"+id;audio.autoplay=true;document.body.appendChild(audio);}audio.srcObject=e.streams[0];};
  pc.onicecandidate=e=>{if(e.candidate)socket.emit("voice-signal",{to:id,candidate:e.candidate});};
  pc.onconnectionstatechange=()=>{if(["failed","closed","disconnected"].includes(pc.connectionState)){pc.close();peers.delete(id);}};
  if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);socket.emit("voice-signal",{to:id,description:pc.localDescription});}
}
socket.on("voice-signal",async({from,description,candidate})=>{
  if(!micOn)return;
  if(!peers.has(from))await makePeer(from,false);
  const pc=peers.get(from);
  try{
    if(description){await pc.setRemoteDescription(description);if(description.type==="offer"){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("voice-signal",{to:from,description:pc.localDescription});}}
    if(candidate)await pc.addIceCandidate(candidate);
  }catch(err){console.warn("Voice connection:",err);}
});
$("mic").onclick=async()=>{
  if(micOn){localStream?.getTracks().forEach(t=>t.stop());localStream=null;micOn=false;for(const pc of peers.values())pc.close();peers.clear();$("mic").textContent="🎙 Włącz mikrofon";notice("Mikrofon wyłączony.");return;}
  try{
    localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    micOn=true;$("mic").textContent="🔴 Wyłącz mikrofon";
    for(const p of players)if(p.id!==myId)await makePeer(p.id,true);
    notice("Mikrofon działa. Słychać waszą ekipę!");
  }catch(e){notice("Nie udało się uzyskać dostępu do mikrofonu. Sprawdź uprawnienia przeglądarki.");}
};
