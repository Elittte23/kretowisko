import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
const socket=io(),$=id=>document.getElementById(id);
let myId=null,roomCode=null,players=[],pickups=[],boss=null,mapName="",remi=null,micOn=false,localStream=null;
let chosenSkin="jungle";const skinSelect=$("skin");if(skinSelect){chosenSkin=skinSelect.value;skinSelect.addEventListener("change",()=>{chosenSkin=skinSelect.value;drawSkinPreview();});}
function drawSkinPreview(){const c=$("skinPreview");if(!c)return;const x=c.getContext("2d");x.clearRect(0,0,c.width,c.height);x.fillStyle=skinSelect.options[skinSelect.selectedIndex].dataset.color;x.beginPath();x.arc(45,42,24,0,Math.PI*2);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(37,36,4,0,7);x.arc(53,36,4,0,7);x.fill();}
drawSkinPreview();
$("join").onclick=()=>{ $("error").textContent="";socket.emit("join",{name:$("name").value,roomCode:$("room").value.trim(),skin:chosenSkin},r=>{if(r.error){$("error").textContent=r.error;return;}myId=r.id;roomCode=r.code;$("roomLabel").textContent=" • EKIPA "+roomCode;$("lobby").hidden=true;$("game").hidden=false;init3D();});};
$("copy").onclick=()=>navigator.clipboard.writeText(roomCode).then(()=>$("copy").textContent="SKOPIOWANO!");
function notice(s){const e=document.createElement("div");e.textContent="• "+s;$("feed").prepend(e);setTimeout(()=>e.remove(),4500);}socket.on("notice",notice);
const skinColors={jungle:0x55c96b,lava:0xff704f,ice:0x75d9ff,royal:0xb58aff,banana:0xffe05b,shadow:0x343849};
let scene,camera,renderer,clock,meGroup,playerMeshes=new Map(),pickupMeshes=new Map(),bossGroup,remiGroup,arenaRoot,camYaw=0,keys={};let inputTimer;
function mat(color,roughness=.8){return new THREE.MeshStandardMaterial({color,roughness});}
function box(parent,x,y,z,sx,sy,sz,color){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function sphere(parent,x,y,z,r,color){const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),mat(color));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function makeCharacter(color,skin){const g=new THREE.Group(),c=mat(color),dark=mat(0x26384a),white=mat(0xffffff),black=mat(0x18202b);
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.48,.65,4,8),c);body.position.y=1.05;body.castShadow=true;g.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.38,16,12),mat(0xf1c49b));head.position.y=1.95;head.castShadow=true;g.add(head);
 for(const x of [-.14,.14]){const eye=sphere(g,x,2.02,.32,.055,0xffffff);sphere(g,x,2.02,.37,.025,0x18202b);}
 for(const x of [-.27,.27]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.5,3,6),c);arm.position.set(x,1.08,0);arm.rotation.z=x<0?-.3:.3;g.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.48,3,6),dark);leg.position.set(x*.65,.35,0);g.add(leg);}
 if(skin==="royal"){const crown=new THREE.Mesh(new THREE.ConeGeometry(.34,.38,5),mat(0xffd34e));crown.position.y=2.38;g.add(crown);}
 if(skin==="ice"){const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.045,8,24),mat(0xc9f5ff));ring.rotation.x=Math.PI/2;ring.position.y=.9;g.add(ring);}
 if(skin==="lava"){sphere(g,0,2.4,0,.17,0xff9a32);}
 if(skin==="banana"){sphere(g,-.3,1.8,.22,.12,0xfff3a0);sphere(g,.3,1.8,.22,.12,0xfff3a0);}
 if(skin==="shadow"){sphere(g,0,2.02,.34,.12,0xb7bdd0);}
 g.userData.skin=skin;return g;}
function makePickup(type){const g=new THREE.Group();const gold=mat(0xffcf4b),steel=mat(0x6da9d6),green=mat(0x54c878),pink=mat(0xe85baa);
 if(type==="DASH"){const body=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.7,10),gold);body.rotation.z=Math.PI/2;g.add(body);const nose=new THREE.Mesh(new THREE.ConeGeometry(.32,.55,8),mat(0xfff1a0));nose.rotation.z=-Math.PI/2;nose.position.x=.55;g.add(nose);box(g,-.1,.42,0,.45,.08,.18,0xff8c28);}
 else if(type==="SPRING"){const base=box(g,0,.12,0,.65,.22,.65,0x278a55);const coil=new THREE.Mesh(new THREE.TorusGeometry(.24,.07,8,16),green);coil.position.y=.5;g.add(coil);const top=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.12,12),mat(0x9cffbd));top.position.y=.8;g.add(top);}
 else if(type==="SHIELD"){const shield=new THREE.Mesh(new THREE.CylinderGeometry(.52,.38,.16,6),steel);shield.position.y=.48;shield.rotation.x=Math.PI/2;g.add(shield);const emblem=sphere(g,0,.5,.12,.17,0xffffff);}
 else{const brain=new THREE.Mesh(new THREE.IcosahedronGeometry(.48,1),pink);brain.position.y=.5;g.add(brain);sphere(g,-.15,.85,0,.2,0xffb3df);sphere(g,.16,.85,0,.2,0xffb3df);}
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g;}
function init3D(){if(renderer)return;
 scene=new THREE.Scene();scene.background=new THREE.Color(0x91d9e7);scene.fog=new THREE.Fog(0x91d9e7,45,105);
 camera=new THREE.PerspectiveCamera(65,1,.1,180);camera.position.set(0,6,10);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
 const old=$("world");old.replaceWith(renderer.domElement);renderer.domElement.id="world";renderer.domElement.style.touchAction="none";
 scene.add(new THREE.HemisphereLight(0xdff7ff,0x557044,2));const sun=new THREE.DirectionalLight(0xfff1d0,2.3);sun.position.set(-20,35,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);
 arenaRoot=new THREE.Group();scene.add(arenaRoot);
 const ground=new THREE.Mesh(new THREE.CylinderGeometry(48,50,1.5,64),mat(0x5b9c62));ground.position.y=-.8;ground.receiveShadow=true;arenaRoot.add(ground);
 const grass=new THREE.Mesh(new THREE.CircleGeometry(44,64),mat(0x91c96b));grass.rotation.x=-Math.PI/2;grass.position.y=-.02;arenaRoot.add(grass);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(47,.8,8,64),mat(0x334b38));rim.rotation.x=Math.PI/2;rim.position.y=.1;arenaRoot.add(rim);
 // Dżunglowe przeszkody: pnie, głazy i ruiny, po których można biegać dookoła.
 for(const [x,z,r] of [[-13,-5,2.5],[13,-5,2.5],[-28,18,2],[28,18,2],[0,-31,3.5],[-24,-24,2],[24,-25,2],[0,28,2.5]]){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(r*.7,r,r*2.1,9),mat(0x79502e));trunk.position.set(x,r*1.05,z);trunk.castShadow=true;arenaRoot.add(trunk);const crown=sphere(arenaRoot,x,r*2.3,z,r*1.5,0x28794a);crown.position.y=r*2.6;}
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,x=Math.cos(a)*46,z=Math.sin(a)*46;const trunk=box(arenaRoot,x,1.5,z,.7,3,.7,0x765034);sphere(arenaRoot,x,3.8,z,1.9,0x28794a);}
 bossGroup=new THREE.Group();sphere(bossGroup,0,1.6,0,1.35,0x171923);sphere(bossGroup,0,2.8,.1,.95,0x252a35);sphere(bossGroup,0,2.5,.85,.55,0x9b735e);for(const x of [-.35,.35])sphere(bossGroup,x,3.05,.78,.13,0xff3030);const crown=new THREE.Mesh(new THREE.ConeGeometry(.75,.7,5),mat(0xffcc4d));crown.position.y=3.8;bossGroup.add(crown);scene.add(bossGroup);
 remiGroup=new THREE.Group();sphere(remiGroup,0,1,0,.55,0x315b35);sphere(remiGroup,0,1.85,.1,.42,0xf1c49b);const cuk=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.95,4,8),mat(0x65c94b));cuk.position.set(.65,1.65,.2);cuk.rotation.z=-.8;remiGroup.add(cuk);scene.add(remiGroup);
 clock=new THREE.Clock();window.addEventListener("resize",resize3D);resize3D();renderer.domElement.addEventListener("pointerdown",e=>{renderer.domElement.setPointerCapture(e.pointerId);keys.drag=true;keys.mx=e.clientX;});renderer.domElement.addEventListener("pointerup",()=>keys.drag=false);renderer.domElement.addEventListener("pointermove",e=>{if(keys.drag){camYaw-=(e.clientX-keys.mx)*.006;keys.mx=e.clientX;}});
 window.addEventListener("keydown",e=>{keys[e.code]=true;if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();});window.addEventListener("keyup",e=>keys[e.code]=false);
 inputTimer=setInterval(sendInput,33);animate();}
function resize3D(){if(!renderer)return;const w=renderer.domElement.clientWidth||innerWidth,h=w*.5625;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function sendInput(){if(!myId||!renderer)return;let x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),z=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);const c=Math.cos(camYaw),s=Math.sin(camYaw),wx=x*c+z*s,wz=-x*s+z*c;socket.emit("input",{x:wx,z:wz,left:wx<-.15,right:wx>.15,jump:!!keys.Space,use:!!keys.KeyE});}
function syncGroup(map,id,create){let g=map.get(id);if(!g){g=create();map.set(id,g);scene.add(g);}return g;}
function animate(){requestAnimationFrame(animate);if(!renderer)return;const dt=Math.min(clock.getDelta(),.05),me=players.find(p=>p.id===myId);
 for(const p of players){const g=syncGroup(playerMeshes,p.id,()=>makeCharacter(skinColors[p.skin]||0x55c96b,p.skin));g.visible=p.alive;if(!p.alive)continue;g.position.set(p.x,0,p.z);g.rotation.y=p.rotation||0;if(p.invuln>Date.now())g.traverse(o=>{if(o.isMesh)o.material.transparent=true,o.material.opacity=.65;});else g.traverse(o=>{if(o.isMesh)o.material.transparent=false,o.material.opacity=1;});}
 for(const [id,g] of playerMeshes)if(!players.some(p=>p.id===id)){scene.remove(g);playerMeshes.delete(id);}
 const active=new Set();for(const a of pickups){active.add(a.id);const g=syncGroup(pickupMeshes,a.id,()=>makePickup(a.type));g.position.set(a.x,.65+Math.sin(Date.now()/240+a.x)*.18,a.z);g.rotation.y+=dt*1.4;g.rotation.z=Math.sin(Date.now()/400+a.z)*.12;}
 for(const [id,g] of pickupMeshes)if(!active.has(id)){scene.remove(g);pickupMeshes.delete(id);}
 if(boss){bossGroup.visible=true;bossGroup.position.set(boss.x,0,boss.z);bossGroup.rotation.y=Math.sin(Date.now()/500)*.15;}else bossGroup.visible=false;
 if(remi){remiGroup.visible=true;remiGroup.position.set(remi.x,0,remi.z);remiGroup.rotation.y=Math.sin(Date.now()/700)*.5;}else remiGroup.visible=false;
 if(me){const dir=new THREE.Vector3(Math.sin(camYaw),0,Math.cos(camYaw));const desired=new THREE.Vector3(me.x,0,me.z).addScaledVector(dir,-8).add(new THREE.Vector3(0,5.5,0));camera.position.lerp(desired,.12);const look=new THREE.Vector3(me.x,1.2,me.z).addScaledVector(dir,2);camera.lookAt(look);meGroup=playerMeshes.get(myId);}
 renderer.render(scene,camera);}
socket.on("state",s=>{players=s.players||[];pickups=s.pickups||[];boss=s.boss||null;remi=s.remi||null;mapName=s.map||"";$("players").textContent=players.filter(p=>p.alive).length+" żyje / "+players.length;$("event").textContent=s.event||"Przetrwaj na arenie";const me=players.find(p=>p.id===myId);$("status").textContent=me?(me.alive?"GADŻET: "+(me.gadget||"BRAK")+" — E, aby użyć • BRAINROTY: "+me.brainrots+" • WYNIK: "+me.score:"💀 SKILL ISSUE — odpadłeś!"):"";if(micOn)for(const p of players)if(p.id!==myId&&!peers.has(p.id))makePeer(p.id,true);});
const peers=new Map();
async function makePeer(id,initiator){if(peers.has(id))return;const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});peers.set(id,pc);if(localStream)localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));pc.ontrack=e=>{let a=document.getElementById("audio-"+id);if(!a){a=document.createElement("audio");a.id="audio-"+id;a.autoplay=true;document.body.appendChild(a);}a.srcObject=e.streams[0];};pc.onicecandidate=e=>{if(e.candidate)socket.emit("voice-signal",{to:id,candidate:e.candidate});};if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);socket.emit("voice-signal",{to:id,description:pc.localDescription});}}
socket.on("voice-signal",async({from,description,candidate})=>{if(!micOn)return;if(!peers.has(from))await makePeer(from,false);const pc=peers.get(from);try{if(description){await pc.setRemoteDescription(description);if(description.type==="offer"){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("voice-signal",{to:from,description:pc.localDescription});}}if(candidate)await pc.addIceCandidate(candidate);}catch(e){console.warn(e);}});
$("mic").onclick=async()=>{if(micOn){localStream?.getTracks().forEach(t=>t.stop());localStream=null;micOn=false;for(const pc of peers.values())pc.close();peers.clear();$("mic").textContent="🎙 Włącz mikrofon";notice("Mikrofon wyłączony.");return;}try{localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});micOn=true;$("mic").textContent="🔴 Wyłącz mikrofon";for(const p of players)if(p.id!==myId)await makePeer(p.id,true);notice("Mikrofon działa!");}catch(e){notice("Brak dostępu do mikrofonu.");}};
