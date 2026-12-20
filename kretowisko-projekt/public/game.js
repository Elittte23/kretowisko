import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
const socket=io(),$=id=>document.getElementById(id);
let myId=null,roomCode=null,players=[],pickups=[],mapName="",remi=null,micOn=false,localStream=null;
let chosenSkin="jungle";const skinSelect=$("skin");if(skinSelect){chosenSkin=skinSelect.value;skinSelect.addEventListener("change",()=>{chosenSkin=skinSelect.value;drawSkinPreview();});}
function drawSkinPreview(){const c=$("skinPreview");if(!c)return;const x=c.getContext("2d");x.clearRect(0,0,c.width,c.height);x.fillStyle=skinSelect.options[skinSelect.selectedIndex].dataset.color;x.beginPath();x.arc(45,42,24,0,Math.PI*2);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(37,36,4,0,7);x.arc(53,36,4,0,7);x.fill();}
drawSkinPreview();
$("join").onclick=()=>{ $("error").textContent="";socket.emit("join",{name:$("name").value,roomCode:$("room").value.trim(),skin:chosenSkin,playerClass:$("playerClass").value},r=>{if(r.error){$("error").textContent=r.error;return;}myId=r.id;roomCode=r.code;$("roomLabel").textContent=" • EKIPA "+roomCode;$("lobby").hidden=true;$("game").hidden=false;init3D();});};
$("copy").onclick=()=>navigator.clipboard.writeText(roomCode).then(()=>$("copy").textContent="SKOPIOWANO!");
function notice(s){const e=document.createElement("div");e.textContent="• "+s;$("feed").prepend(e);setTimeout(()=>e.remove(),4500);}socket.on("notice",notice);
const skinColors={jungle:0x55c96b,lava:0xff704f,ice:0x75d9ff,royal:0xb58aff,banana:0xffe05b,shadow:0x8792b8};
let scene,camera,renderer,clock,meGroup,playerMeshes=new Map(),pickupMeshes=new Map(),remiGroup,arenaRoot,camYaw=0,keys={};let inputTimer;
function mat(color,roughness=.8){return new THREE.MeshStandardMaterial({color,roughness,emissive:color,emissiveIntensity:.16});}
function box(parent,x,y,z,sx,sy,sz,color){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function sphere(parent,x,y,z,r,color){const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),mat(color));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function makeCharacter(color,skin){const g=new THREE.Group(),c=new THREE.MeshStandardMaterial({color,roughness:.58,emissive:color,emissiveIntensity:.42}),dark=mat(0x26384a),white=mat(0xffffff),black=mat(0x18202b);
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.48,.65,4,8),c);body.position.y=1.05;body.castShadow=true;g.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.38,16,12),mat(0xf1c49b));head.position.y=1.95;head.castShadow=true;g.add(head);
 for(const x of [-.14,.14]){const eye=sphere(g,x,2.02,.32,.055,0xffffff);sphere(g,x,2.02,.37,.025,0x18202b);}
 for(const x of [-.27,.27]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.5,3,6),c);arm.position.set(x,1.08,0);arm.rotation.z=x<0?-.3:.3;g.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.48,3,6),dark);leg.position.set(x*.65,.35,0);g.add(leg);}
 if(skin==="royal"){const crown=new THREE.Mesh(new THREE.ConeGeometry(.34,.38,5),mat(0xffd34e));crown.position.y=2.38;g.add(crown);}
 if(skin==="ice"){const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.045,8,24),mat(0xc9f5ff));ring.rotation.x=Math.PI/2;ring.position.y=.9;g.add(ring);}
 if(skin==="lava"){sphere(g,0,2.4,0,.17,0xff9a32);}
 if(skin==="banana"){sphere(g,-.3,1.8,.22,.12,0xfff3a0);sphere(g,.3,1.8,.22,.12,0xfff3a0);}
 if(skin==="shadow"){sphere(g,0,2.02,.34,.12,0xb7bdd0);}
 const marker=new THREE.Mesh(new THREE.TorusGeometry(.78,.075,10,40),new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:.98}));marker.rotation.x=-Math.PI/2;marker.position.y=.08;g.add(marker);const marker2=new THREE.Mesh(new THREE.TorusGeometry(.58,.025,8,32),new THREE.MeshBasicMaterial({color:0xffdf8a,transparent:true,opacity:.9}));marker2.rotation.x=-Math.PI/2;marker2.position.y=.1;g.add(marker2);g.userData.skin=skin;return g;}
function makePickup(type){const g=new THREE.Group();const gold=mat(0xffcf4b),steel=mat(0x6da9d6),green=mat(0x54c878),pink=mat(0xe85baa);
 if(type==="DASH"){const body=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.7,10),gold);body.rotation.z=Math.PI/2;g.add(body);const nose=new THREE.Mesh(new THREE.ConeGeometry(.32,.55,8),mat(0xfff1a0));nose.rotation.z=-Math.PI/2;nose.position.x=.55;g.add(nose);box(g,-.1,.42,0,.45,.08,.18,0xff8c28);}
 else if(type==="SPRING"){const base=box(g,0,.12,0,.65,.22,.65,0x278a55);const coil=new THREE.Mesh(new THREE.TorusGeometry(.24,.07,8,16),green);coil.position.y=.5;g.add(coil);const top=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.12,12),mat(0x9cffbd));top.position.y=.8;g.add(top);}
 else if(type==="SHIELD"){const shield=new THREE.Mesh(new THREE.CylinderGeometry(.52,.38,.16,6),steel);shield.position.y=.48;shield.rotation.x=Math.PI/2;g.add(shield);const emblem=sphere(g,0,.5,.12,.17,0xffffff);}
 else{const brain=new THREE.Mesh(new THREE.IcosahedronGeometry(.48,1),pink);brain.position.y=.5;g.add(brain);sphere(g,-.15,.85,0,.2,0xffb3df);sphere(g,.16,.85,0,.2,0xffb3df);}
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g;}

const MAP_META={
 "KATOWICE":{bg:0x171b22,fog:0x242a31,floor:0x45464a,accent:0xe6a43b},
 "ŁÓDŹ":{bg:0x20202a,fog:0x3a3030,floor:0x62534a,accent:0xd9a66c},
 "SKAWICA":{bg:0x9dbbd0,fog:0xa8c6d8,floor:0x426b4c,accent:0xe7f0f3},
 "BOBROWNIKI":{bg:0x18202b,fog:0x283a4b,floor:0x3b5363,accent:0x5ed5d1},
 "DISCORD":{bg:0x202238,fog:0x34375b,floor:0x42456c,accent:0x8e91ff},
 "TURKEY":{bg:0x4c3025,fog:0x8c5b3e,floor:0xb4774d,accent:0xffd08a}
};
function buildMap(name){
 const m=MAP_META[name]||MAP_META.KATOWICE;scene.background=new THREE.Color(m.bg);scene.fog=new THREE.FogExp2(m.fog,.0055);
 const ground=new THREE.Mesh(new THREE.CylinderGeometry(62,64,2,80),mat(0x282832));ground.position.y=-1;ground.receiveShadow=true;arenaRoot.add(ground);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(58,80),mat(m.floor));floor.rotation.x=-Math.PI/2;floor.position.y=.015;arenaRoot.add(floor);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(60,.95,12,120),mat(m.accent));rim.rotation.x=Math.PI/2;rim.position.y=.1;arenaRoot.add(rim);
 const landmark=(x,z,h,w,color)=>{const p=box(arenaRoot,x,h/2,z,w,h,w,color); arenaRoot=new THREE.Group();scene.add(arenaRoot);buildMap(mapName);
++)box(arenaRoot,x+j*1.2,2+j*2,z+2,1,.25,1,0x5ed5d1);}
  for(let i=0;i<12;i++){const x=rand(-45,45),z=rand(-45,45);const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(2+Math.random()*2),mat(0x626b70));rock.position.set(x,1,z);arenaRoot.add(rock);}
 }else if(name==="DISCORD"){
  // surreal voice-chat dimension: giant floating panels, glowing portals, pixel pillars
  for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*34,z=Math.sin(a)*34;const panel=box(arenaRoot,x,7,z,9,12,.7,0x34385f);panel.rotation.y=-a;for(let y=0;y<3;y++)box(arenaRoot,x,3+y*3,z+.5,7,.16,.12,m.accent);}
  for(const [x,z] of [[-22,-20],[22,-20],[-22,20],[22,20]]){const portal=new THREE.Mesh(new THREE.TorusGeometry(4,.45,12,40),mat(m.accent));portal.position.set(x,4,z);portal.rotation.y=.5;arenaRoot.add(portal);}
  for(let i=0;i<18;i++){const x=rand(-45,45),z=rand(-45,45);if(Math.hypot(x,z)>15){const cube=box(arenaRoot,x,rand(3,10),z,rand(1,3),rand(1,3),rand(1,3),i%2?0x6268a4:0x9a70ca);cube.rotation.set(rand(0,2),rand(0,2),rand(0,2));}}
 }else{
  // Turkey: Cappadocia-inspired ochre canyon, fairy chimneys and ruins
  for(let i=0;i<28;i++){const a=i/28*Math.PI*2,d=43+(i%3)*4,x=Math.cos(a)*d,z=Math.sin(a)*d;const cone=new THREE.Mesh(new THREE.ConeGeometry(3+(i%3),8+(i%4)*2,6),mat(i%2?0xa86c43:0x79503b));cone.position.set(x,4,z);arenaRoot.add(cone);const cap=sphere(arenaRoot,x,9+(i%4)*2,z,1.5,0x4b3830);}
  for(const [x,z] of [[-20,-12],[20,-10],[-25,22],[25,24]]){landmark(x,z,12,5,0x9b6543);for(let y=3;y<10;y+=3)box(arenaRoot,x,y,z+2.6,1.2,1.5,.15,0x332923);}
  for(let i=0;i<6;i++){const balloon=new THREE.Group();const x=-35+i*14,z=(i%2?20:-25);const b=new THREE.Mesh(new THREE.SphereGeometry(2.2,12,10),mat([0xd65c48,0xe8c06a,0x6c9b9d][i%3]));b.position.set(x,16+(i%3)*2,z);balloon.add(b);const basket=box(balloon,x,12+(i%3)*2,z,.8,.7,.8,0x65452e);arenaRoot.add(balloon);}
 }
 for(let i=0;i<3;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(12+i*9,.045,6,100),new THREE.MeshStandardMaterial({color:m.accent,emissive:m.accent,emissiveIntensity:.35}));ring.rotation.x=Math.PI/2;ring.position.y=.07+i*.01;arenaRoot.add(ring);}
}
\nfunction init3D(){if(renderer)return;
 scene=new THREE.Scene();scene.background=new THREE.Color(0x090b12);scene.fog=new THREE.FogExp2(0x171820,.012);
 camera=new THREE.PerspectiveCamera(65,1,.1,180);camera.position.set(0,6,10);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false}); renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 const old=$("world");old.replaceWith(renderer.domElement);renderer.domElement.id="world";renderer.domElement.style.touchAction="none";
 scene.add(new THREE.HemisphereLight(0xd8d5e8,0x37313a,1.35));const sun=new THREE.DirectionalLight(0xf3dfbd,2.1);sun.position.set(-20,35,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);scene.add(sun);const moon=new THREE.DirectionalLight(0x8195c8,.55);moon.position.set(25,18,-20);scene.add(moon);const graceLight=new THREE.PointLight(0xffbd45,3.2,38);graceLight.position.set(0,7,0);scene.add(graceLight);
 arenaRoot=new THREE.Group();scene.add(arenaRoot);
 const ground=new THREE.Mesh(new THREE.CylinderGeometry(48,50,2,64),mat(0x282832));ground.position.y=-1;ground.receiveShadow=true;arenaRoot.add(ground);
 const grass=new THREE.Mesh(new THREE.CircleGeometry(44,64),mat(0x34333a));grass.rotation.x=-Math.PI/2;grass.position.y=.015;arenaRoot.add(grass);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(47,.85,10,96),mat(0x78623c));rim.rotation.x=Math.PI/2;rim.position.y=.1;arenaRoot.add(rim);
 // Kamienna arena, stare grobowce i popękane kolumny w mrocznym fantasy.
 for(let ring=0;ring<3;ring++){const rune=new THREE.Mesh(new THREE.TorusGeometry(8+ring*5,.045,6,96),new THREE.MeshStandardMaterial({color:ring===0?0xc99a42:0x78633f,emissive:0x8c5a1d,emissiveIntensity:.65,roughness:.5}));rune.rotation.x=Math.PI/2;rune.position.y=.06+ring*.012;arenaRoot.add(rune);}
 for(const [x,z,h] of [[-13,-5,5],[13,-5,4],[-28,18,6],[28,18,5],[0,-31,7],[-24,-24,4],[24,-25,5],[0,28,6],[-35,-8,4],[35,-8,5]]){const pillar=box(arenaRoot,x,h/2,z,1.8,h,1.8,0x55515a);pillar.rotation.y=.18;box(arenaRoot,x,h+.25,z,2.5,.5,2.5,0x777078);const crack=box(arenaRoot,x+.55,h*.55,z+.95,.08,h*.35,.08,0x17171e);crack.rotation.z=.2;}
 for(let i=0;i<30;i++){const a=i/30*Math.PI*2,x=Math.cos(a)*46,z=Math.sin(a)*46;const h=2.2+(i%4)*.65;const trunk=box(arenaRoot,x,h/2,z,.65,h,.65,0x39343a);trunk.rotation.z=Math.sin(i*8)*.16;box(arenaRoot,x,h,z,.95,.25,.95,0x6c6260);}
 // Złote, odległe Drzewo Łaski jako świetlista sylwetka nad ruinami.
 const erdtree=new THREE.Group();erdtree.position.set(-4,0,-38);arenaRoot.add(erdtree);
 const bark=mat(0x6d4a2d),goldGlow=new THREE.MeshStandardMaterial({color:0xe9b94e,emissive:0xc98724,emissiveIntensity:1.35,roughness:.45});
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.8,2.1,20,9),bark);trunk.position.y=10;erdtree.add(trunk);
 for(let i=0;i<11;i++){const branch=new THREE.Mesh(new THREE.CylinderGeometry(.08,.38,7+((i%3)*1.5),7),goldGlow);branch.position.set(Math.sin(i*2.4)*2.5,13+(i%4)*2,Math.cos(i*2.4)*1.8);branch.rotation.z=(i%2?-.55:.55);branch.rotation.x=.25;erdtree.add(branch);const glow=sphere(erdtree,branch.position.x*1.3,17+(i%4)*1.7,branch.position.z,1.15,0xd7a63f);glow.material=goldGlow;}
 const treeLight=new THREE.PointLight(0xffc45a,5,55);treeLight.position.set(0,14,0);erdtree.add(treeLight);
 // Zawieszone w powietrzu złote iskry.
 const emberGeo=new THREE.BufferGeometry(),emberPositions=[];for(let i=0;i<180;i++)emberPositions.push((Math.random()-.5)*88,Math.random()*18,(Math.random()-.5)*88);emberGeo.setAttribute("position",new THREE.Float32BufferAttribute(emberPositions,3));const embers=new THREE.Points(emberGeo,new THREE.PointsMaterial({color:0xe6b85d,size:.16,transparent:true,opacity:.75}));arenaRoot.add(embers);
 remiGroup=new THREE.Group();sphere(remiGroup,0,1,0,.55,0x315b35);sphere(remiGroup,0,1.85,.1,.42,0xf1c49b);const cuk=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.95,4,8),mat(0x65c94b));cuk.position.set(.65,1.65,.2);cuk.rotation.z=-.8;remiGroup.add(cuk);scene.add(remiGroup);
 clock=new THREE.Clock();window.addEventListener("resize",resize3D);resize3D();renderer.domElement.addEventListener("pointerdown",e=>{renderer.domElement.setPointerCapture(e.pointerId);keys.drag=true;keys.mx=e.clientX;});renderer.domElement.addEventListener("pointerup",()=>keys.drag=false);renderer.domElement.addEventListener("pointermove",e=>{if(keys.drag){camYaw-=(e.clientX-keys.mx)*.006;keys.mx=e.clientX;}});
 renderer.domElement.tabIndex=0;renderer.domElement.style.outline="none";const movementKeys=["KeyW","KeyA","KeyS","KeyD","Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"];const keyMap={w:"KeyW",a:"KeyA",s:"KeyS",d:"KeyD",arrowup:"ArrowUp",arrowdown:"ArrowDown",arrowleft:"ArrowLeft",arrowright:"ArrowRight"," ":"Space"};const setMoveKey=(e,on)=>{const code=movementKeys.includes(e.code)?e.code:keyMap[String(e.key||"").toLowerCase()];if(code){keys[code]=on;const d=$("input-debug");if(d&&on)d.textContent="KLAWIATURA OK: "+code+" • wysyłam ruch…";e.preventDefault();}};window.addEventListener("keydown",e=>setMoveKey(e,true),{capture:true});window.addEventListener("keyup",e=>setMoveKey(e,false),{capture:true});window.addEventListener("blur",()=>{for(const k of movementKeys)keys[k]=false;});renderer.domElement.addEventListener("click",()=>renderer.domElement.focus());requestAnimationFrame(()=>renderer.domElement.focus());
 inputTimer=setInterval(sendInput,33);animate();}
function resize3D(){if(!renderer)return;const w=renderer.domElement.clientWidth||innerWidth,h=renderer.domElement.clientHeight||w*.5625;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
$("fullscreen").onclick=async()=>{try{if(!document.fullscreenElement)await $("game").requestFullscreen();else await document.exitFullscreen();}catch(e){notice("Pełny ekran niedostępny w tej przeglądarce.");}};document.addEventListener("fullscreenchange",()=>{const on=!!document.fullscreenElement;$("fullscreen").textContent=on?"⛶ WYJDŹ Z PEŁNEGO EKRANU":"⛶ PEŁNY EKRAN";$("game").classList.toggle("is-fullscreen",on);requestAnimationFrame(resize3D);});
function sendInput(){if(!myId||!socket.connected)return;let x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),z=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);const c=Math.cos(camYaw),s=Math.sin(camYaw),wx=x*c+z*s,wz=-x*s+z*c;socket.emit("input",{x:wx,z:wz,left:wx<-.15,right:wx>.15,jump:!!keys.Space,use:!!keys.KeyE});const d=$("input-debug");if(d&&Math.abs(wx)+Math.abs(wz)>.01)d.textContent="KLAWIATURA OK • x="+wx.toFixed(2)+" z="+wz.toFixed(2)+" • "+(socket.connected?"SERWER POŁĄCZONY":"BRAK POŁĄCZENIA");}
function syncGroup(map,id,create){let g=map.get(id);if(!g){g=create();map.set(id,g);scene.add(g);}return g;}
function animate(){requestAnimationFrame(animate);if(!renderer)return;const dt=Math.min(clock.getDelta(),.05),me=players.find(p=>p.id===myId);
 for(const p of players){const g=syncGroup(playerMeshes,p.id,()=>makeCharacter(skinColors[p.skin]||0x55c96b,p.skin));g.visible=p.alive;if(!p.alive)continue;g.scale.setScalar(p.id===myId?1.18:1);g.position.set(p.x,0,p.z);g.rotation.y=p.rotation||0;if(p.invuln>Date.now())g.traverse(o=>{if(o.isMesh)o.material.transparent=true,o.material.opacity=.65;});else g.traverse(o=>{if(o.isMesh)o.material.transparent=false,o.material.opacity=1;});}
 for(const [id,g] of playerMeshes)if(!players.some(p=>p.id===id)){scene.remove(g);playerMeshes.delete(id);}
 const active=new Set();for(const a of pickups){active.add(a.id);const g=syncGroup(pickupMeshes,a.id,()=>makePickup(a.type));g.position.set(a.x,.65+Math.sin(Date.now()/240+a.x)*.18,a.z);g.rotation.y+=dt*1.4;g.rotation.z=Math.sin(Date.now()/400+a.z)*.12;}
 for(const [id,g] of pickupMeshes)if(!active.has(id)){scene.remove(g);pickupMeshes.delete(id);}
 if(remi){remiGroup.visible=true;remiGroup.position.set(remi.x,0,remi.z);remiGroup.rotation.y=Math.sin(Date.now()/700)*.5;}else remiGroup.visible=false;
 if(me){const dir=new THREE.Vector3(Math.sin(camYaw),0,Math.cos(camYaw));const desired=new THREE.Vector3(me.x,0,me.z).addScaledVector(dir,-8).add(new THREE.Vector3(0,5.5,0));camera.position.lerp(desired,.12);const look=new THREE.Vector3(me.x,1.2,me.z).addScaledVector(dir,2);camera.lookAt(look);meGroup=playerMeshes.get(myId);}
 renderer.render(scene,camera);}
socket.on("connect",()=>{const d=$("input-debug");if(d)d.textContent="SERWER POŁĄCZONY • "+socket.id;});socket.on("disconnect",()=>{const d=$("input-debug");if(d)d.textContent="BRAK POŁĄCZENIA Z SERWEREM";});socket.on("state",s=>{players=s.players||[];pickups=s.pickups||[];remi=s.remi||null;mapName=s.map||"";$("players").textContent=players.filter(p=>p.alive).length+" żyje / "+players.length;$("event").textContent=s.event||"Przetrwaj na arenie";const label=$("map-label");if(label)label.textContent="MAPA: "+mapName;const me=players.find(p=>p.id===myId);$("status").textContent=me?(me.alive?"GADŻET: "+(me.gadget||"BRAK")+" — E, aby użyć • BRAINROTY: "+me.brainrots+" • WYNIK: "+me.score:"💀 SKILL ISSUE — odpadłeś!"):"";if(micOn)for(const p of players)if(p.id!==myId&&!peers.has(p.id))makePeer(p.id,true);});
const peers=new Map();
async function makePeer(id,initiator){if(peers.has(id))return;const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});peers.set(id,pc);if(localStream)localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));pc.ontrack=e=>{let a=document.getElementById("audio-"+id);if(!a){a=document.createElement("audio");a.id="audio-"+id;a.autoplay=true;document.body.appendChild(a);}a.srcObject=e.streams[0];};pc.onicecandidate=e=>{if(e.candidate)socket.emit("voice-signal",{to:id,candidate:e.candidate});};if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);socket.emit("voice-signal",{to:id,description:pc.localDescription});}}
socket.on("voice-signal",async({from,description,candidate})=>{if(!micOn)return;if(!peers.has(from))await makePeer(from,false);const pc=peers.get(from);try{if(description){await pc.setRemoteDescription(description);if(description.type==="offer"){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("voice-signal",{to:from,description:pc.localDescription});}}if(candidate)await pc.addIceCandidate(candidate);}catch(e){console.warn(e);}});
$("mic").onclick=async()=>{if(micOn){localStream?.getTracks().forEach(t=>t.stop());localStream=null;micOn=false;for(const pc of peers.values())pc.close();peers.clear();$("mic").textContent="🎙 Włącz mikrofon";notice("Mikrofon wyłączony.");return;}try{localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});micOn=true;$("mic").textContent="🔴 Wyłącz mikrofon";for(const p of players)if(p.id!==myId)await makePeer(p.id,true);notice("Mikrofon działa!");}catch(e){notice("Brak dostępu do mikrofonu.");}};
