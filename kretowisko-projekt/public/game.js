import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
const socket=io(),$=id=>document.getElementById(id);
let myId=null,roomCode=null,players=[],pickups=[],mapName="",remi=null,micOn=false,localStream=null;
let chosenSkin="jungle";const skinSelect=$("skin");if(skinSelect){chosenSkin=skinSelect.value;skinSelect.addEventListener("change",()=>{chosenSkin=skinSelect.value;drawSkinPreview();});}
function drawSkinPreview(){const c=$("skinPreview");if(!c)return;const x=c.getContext("2d");x.clearRect(0,0,c.width,c.height);x.fillStyle=skinSelect.options[skinSelect.selectedIndex].dataset.color;x.beginPath();x.arc(45,42,24,0,Math.PI*2);x.fill();x.fillStyle="#fff";x.beginPath();x.arc(37,36,4,0,7);x.arc(53,36,4,0,7);x.fill();}
drawSkinPreview();
let joining=false;
$("join").onclick=()=>{if(joining)return;joining=true;const btn=$("join");btn.disabled=true;$("error").textContent="";socket.emit("join",{name:$("name").value,roomCode:$("room").value.trim(),skin:chosenSkin,playerClass:$("playerClass").value},r=>{if(r.error){$("error").textContent=r.error;btn.disabled=false;joining=false;return;}myId=r.id;roomCode=r.code;mapName=r.map||"KATOWICE";$("roomLabel").textContent=" • EKIPA "+roomCode;const names=["KATOWICE","ŁÓDŹ","SKAWICA","BOBROWNIKI","DISCORD","TURKEY"];const index=Math.max(0,names.indexOf(mapName));const wheel=$("map-wheel");wheel.style.transform="rotate("+(360*6-index*60)+"deg)";$("map-result").textContent="LOSOWANIE…";setTimeout(()=>{$("map-result").textContent="WYLOSOWANO: "+mapName;$("lobby").hidden=true;$("game").hidden=false;init3D();},4100);});};
$("copy").onclick=()=>navigator.clipboard.writeText(roomCode).then(()=>$("copy").textContent="SKOPIOWANO!");
function notice(s){const e=document.createElement("div");e.textContent="• "+s;$("feed").prepend(e);setTimeout(()=>e.remove(),4500);}socket.on("notice",notice);
const skinColors={jungle:0x55c96b,lava:0xff704f,ice:0x75d9ff,royal:0xb58aff,banana:0xffe05b,shadow:0x8792b8};
let scene,camera,renderer,clock,meGroup,playerMeshes=new Map(),pickupMeshes=new Map(),remiGroup,arenaRoot,camYaw=0,keys={};let inputTimer;
function mat(color,roughness=.88){return new THREE.MeshStandardMaterial({color,roughness,metalness:.06});}
function box(parent,x,y,z,sx,sy,sz,color){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function sphere(parent,x,y,z,r,color){const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),mat(color));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
function makeCharacter(color,skin){
 const g=new THREE.Group();
 const eggMat=new THREE.MeshStandardMaterial({color,roughness:.48,emissive:color,emissiveIntensity:.24});
 const limbMat=new THREE.MeshStandardMaterial({color:0x25212b,roughness:.7});
 const shoeMat=new THREE.MeshStandardMaterial({color:0xf2d27b,roughness:.55});
 // Wielkie jajko zamiast klasycznego ludzika.
 const egg=new THREE.Mesh(new THREE.SphereGeometry(1,28,20),eggMat);
 egg.scale.set(.72,1.02,.64);egg.position.y=1.72;egg.castShadow=true;g.add(egg);
 // Oczy i krzywy uśmiech na przedniej stronie (+Z).
 sphere(g,-.24,1.98,.535,.105,0xffffff);sphere(g,.24,1.98,.535,.105,0xffffff);
 sphere(g,-.215,1.98,.625,.047,0x17131b);sphere(g,.265,1.98,.625,.047,0x17131b);
 const smilePts=[new THREE.Vector3(-.2,1.48,.57),new THREE.Vector3(-.08,1.39,.64),new THREE.Vector3(.08,1.4,.64),new THREE.Vector3(.22,1.51,.56)];
 const smile=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smilePts),18,.035,8,false),new THREE.MeshBasicMaterial({color:0x24151b}));g.add(smile);
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.position.set(side*.66,2.05,0);arm.rotation.z=side*.38;
  const armMesh=new THREE.Mesh(new THREE.CapsuleGeometry(.075,1.0,4,8),limbMat);armMesh.position.y=-.58;armMesh.castShadow=true;arm.add(armMesh);
  const hand=sphere(arm,0,-1.16,.02,.13,color);arms.push(arm);g.add(arm);
  const leg=new THREE.Group();leg.position.set(side*.29,.91,0);
  const legMesh=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.92,4,8),limbMat);legMesh.position.y=-.52;legMesh.castShadow=true;leg.add(legMesh);
  const shoe=new THREE.Mesh(new THREE.SphereGeometry(.19,12,10),shoeMat);shoe.scale.set(1,.62,1.35);shoe.position.set(0,-1.03,.12);leg.add(shoe);legs.push(leg);g.add(leg);
 }
 if(skin==="royal"){const crown=new THREE.Mesh(new THREE.ConeGeometry(.34,.38,5),mat(0xffd34e));crown.position.y=2.78;g.add(crown);}
 if(skin==="ice"){const ring=new THREE.Mesh(new THREE.TorusGeometry(.78,.045,8,24),mat(0xc9f5ff));ring.rotation.x=Math.PI/2;ring.position.y=1.25;g.add(ring);}
 if(skin==="lava")sphere(g,0,2.78,0,.17,0xff9a32);
 if(skin==="banana"){sphere(g,-.48,1.8,.4,.12,0xfff3a0);sphere(g,.48,1.8,.4,.12,0xfff3a0);}
 if(skin==="shadow")sphere(g,0,2.04,.64,.12,0xb7bdd0);
 const marker=new THREE.Mesh(new THREE.TorusGeometry(.78,.075,10,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.98}));marker.rotation.x=-Math.PI/2;marker.position.y=.08;g.add(marker);
 g.userData={skin,arms,legs,body:egg,lastX:null,lastZ:null,targetX:null,targetZ:null,renderX:null,renderZ:null,walkPhase:0,animSpeed:0,invulnState:null};
 return g;
}
function makePickup(type){const g=new THREE.Group();const gold=mat(0xffcf4b),steel=mat(0x6da9d6),green=mat(0x54c878),pink=mat(0xe85baa);
 if(type==="DASH"){const body=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.7,10),gold);body.rotation.z=Math.PI/2;g.add(body);const nose=new THREE.Mesh(new THREE.ConeGeometry(.32,.55,8),mat(0xfff1a0));nose.rotation.z=-Math.PI/2;nose.position.x=.55;g.add(nose);box(g,-.1,.42,0,.45,.08,.18,0xff8c28);}
 else if(type==="SPRING"){const base=box(g,0,.12,0,.65,.22,.65,0x278a55);const coil=new THREE.Mesh(new THREE.TorusGeometry(.24,.07,8,16),green);coil.position.y=.5;g.add(coil);const top=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.12,12),mat(0x9cffbd));top.position.y=.8;g.add(top);}
 else if(type==="SHIELD"){const shield=new THREE.Mesh(new THREE.CylinderGeometry(.52,.38,.16,6),steel);shield.position.y=.48;shield.rotation.x=Math.PI/2;g.add(shield);const emblem=sphere(g,0,.5,.12,.17,0xffffff);}
 else{const brain=new THREE.Mesh(new THREE.IcosahedronGeometry(.48,1),pink);brain.position.y=.5;g.add(brain);sphere(g,-.15,.85,0,.2,0xffb3df);sphere(g,.16,.85,0,.2,0xffb3df);}
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return g;}
function init3D(){if(renderer)return;
 scene=new THREE.Scene();scene.background=new THREE.Color(0x080b14);scene.fog=new THREE.FogExp2(0x171a25,.009);
 camera=new THREE.PerspectiveCamera(60,1,.1,180);camera.position.set(0,3.2,6);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"high-performance"});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=true;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.useLegacyLights=false;
 const old=$("world");old.replaceWith(renderer.domElement);renderer.domElement.id="world";renderer.domElement.style.touchAction="none";
 const sky=new THREE.Mesh(new THREE.SphereGeometry(190,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:"varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",fragmentShader:"varying vec3 vPos;void main(){float h=normalize(vPos).y;vec3 low=vec3(0.035,0.045,0.075);vec3 mid=vec3(0.12,0.14,0.22);vec3 high=vec3(0.012,0.018,0.045);vec3 col=mix(low,mid,smoothstep(-0.25,0.22,h));col=mix(col,high,smoothstep(0.35,0.95,h));gl_FragColor=vec4(col,1.0);}"}));scene.add(sky);
 const starGeo=new THREE.BufferGeometry(),starPos=[];for(let i=0;i<520;i++){const y=THREE.MathUtils.randFloat(-.05,1),a=Math.random()*Math.PI*2,r=170*Math.sqrt(1-y*y);starPos.push(Math.cos(a)*r,y*170,Math.sin(a)*r);}starGeo.setAttribute("position",new THREE.Float32BufferAttribute(starPos,3));scene.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xbac8ed,size:.65,transparent:true,opacity:.62,sizeAttenuation:false})));
 scene.add(new THREE.HemisphereLight(0xc5d0ed,0x28232b,1.05));const sun=new THREE.DirectionalLight(0xffe6c4,3.0);sun.position.set(-24,42,20);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-62;sun.shadow.camera.right=62;sun.shadow.camera.top=62;sun.shadow.camera.bottom=-62;sun.shadow.bias=-.00018;sun.shadow.normalBias=.035;scene.add(sun);const moon=new THREE.DirectionalLight(0x8298d0,.9);moon.position.set(25,18,-20);scene.add(moon);const graceLight=new THREE.PointLight(0xffb84a,4.2,42);graceLight.position.set(0,7,0);scene.add(graceLight);

function buildMap(name){
 arenaRoot=new THREE.Group();scene.add(arenaRoot);
 const colors={KATOWICE:0x45484b,"ŁÓDŹ":0x754b3b,SKAWICA:0x48634a,BOBROWNIKI:0x77716a,DISCORD:0x252044,TURKEY:0xb98a56};
 const ground=new THREE.Mesh(new THREE.CylinderGeometry(49,51,2,64),mat(colors[name]||0x34333a));ground.position.y=-1;ground.receiveShadow=true;arenaRoot.add(ground);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(45,64),mat(name==="SKAWICA"?0x496c50:name==="TURKEY"?0xc49b67:name==="DISCORD"?0x282044:name==="KATOWICE"?0x55514b:name==="ŁÓDŹ"?0x855b49:0x888078));floor.rotation.x=-Math.PI/2;floor.position.y=.015;arenaRoot.add(floor);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(47,.9,10,96),mat(name==="DISCORD"?0x8e5cff:0xd3a65c));rim.rotation.x=Math.PI/2;rim.position.y=.1;arenaRoot.add(rim);
 const addBuilding=(x,z,w,h,d,color,windows=true)=>{box(arenaRoot,x,h/2,z,w,h,d,color);if(windows){for(let y=1.2;y<h-0.4;y+=1.8)for(let xx=-w/2+.8;xx<w/2-.3;xx+=1.5)box(arenaRoot,x+xx,y,z+d/2+.025,.48,.85,.07,0xd8b77a);}};
 const addPine=(x,z,h)=>{const trunk=box(arenaRoot,x,h*.22,z,.45,h*.44,.45,0x59412c);for(let j=0;j<3;j++){const cone=new THREE.Mesh(new THREE.ConeGeometry(1.4-j*.28,h*.48,7),mat(0x244b35));cone.position.set(x,h*.48+j*h*.18,z);arenaRoot.add(cone);}};
 if(name==="KATOWICE"){
  for(const [x,z,w,h,d] of [[-25,-22,15,12,10],[22,-25,17,15,12],[-28,20,18,13,12],[26,20,16,11,11],[0,-36,20,17,9]])addBuilding(x,z,w,h,d,0x674b3c);
  for(const [x,z,h] of [[-17,-14,19],[18,-17,24],[0,28,21]]){const chimney=new THREE.Mesh(new THREE.CylinderGeometry(1.8,2.4,h,12),mat(0x8a4434));chimney.position.set(x,h/2,z);arenaRoot.add(chimney);for(let y=2;y<h;y+=4){const band=new THREE.Mesh(new THREE.TorusGeometry(1.9,.12,6,16),mat(0x3c3533));band.position.set(x,y,z);arenaRoot.add(band);}}
  for(const z of [-8,8]){box(arenaRoot,0,9,z,65,1.2,1.2,0x55595a);for(let x=-28;x<=28;x+=7)box(arenaRoot,x,5.5,z,1,7,.8,0x45494b);}
  for(let i=0;i<18;i++){const x=-38+i*4.4;box(arenaRoot,x,.05,0,2.1,.08,18,0xd6a33c);}
 }else if(name==="ŁÓDŹ"){
  for(const [x,z,w,h,d] of [[-27,-22,18,14,12],[25,-24,20,16,13],[-28,22,20,13,13],[27,22,19,15,12],[0,-37,24,18,10]])addBuilding(x,z,w,h,d,0x8a4938);
  for(const [x,z] of [[-18,-18],[17,-20],[0,30]]){const s=new THREE.Mesh(new THREE.CylinderGeometry(1.6,2.2,18,10),mat(0x743c32));s.position.set(x,9,z);arenaRoot.add(s);}
  for(let i=0;i<12;i++){const x=-33+i*6;box(arenaRoot,x,.08,0,1.3,.12,42,0x4c4845);}
  for(let i=0;i<9;i++){const bale=new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,2.3,12),mat(0xb9a68a));bale.rotation.z=Math.PI/2;bale.position.set(-20+i*5,.7,Math.sin(i)*10);arenaRoot.add(bale);}
 }else if(name==="SKAWICA"){
  const river=new THREE.Mesh(new THREE.BoxGeometry(13,.08,88),new THREE.MeshStandardMaterial({color:0x3d9bb0,metalness:.25,roughness:.2}));river.position.set(5,.08,0);arenaRoot.add(river);
  for(let i=0;i<26;i++){const a=i/26*Math.PI*2,x=Math.cos(a)*43,z=Math.sin(a)*43;addPine(x,z,7+(i%4)*2);}
  for(const [x,z] of [[-22,-18],[-25,15],[24,-22],[27,18]]){const cabin=box(arenaRoot,x,2.2,z,7,4.4,6,0x76513a);const roof=new THREE.Mesh(new THREE.ConeGeometry(5.5,3.8,4),mat(0x3c3028));roof.position.set(x,6,z);roof.rotation.y=Math.PI/4;arenaRoot.add(roof);}
  for(const [x,z,h] of [[-38,-30,18],[38,-30,22],[-40,30,17],[40,30,20]]){const mountain=new THREE.Mesh(new THREE.ConeGeometry(15,h,7),mat(0x59645b));mountain.position.set(x,h/2-1,z);arenaRoot.add(mountain);const snow=new THREE.Mesh(new THREE.ConeGeometry(5,6,7),mat(0xd8ddd2));snow.position.set(x,h-2,z);arenaRoot.add(snow);}
 }else if(name==="BOBROWNIKI"){
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=Math.cos(a)*43,z=Math.sin(a)*43;const cliff=new THREE.Mesh(new THREE.CylinderGeometry(7,11,12+(i%3)*4,6),mat(i%2?0x77716a:0x625e58));cliff.position.set(x,4,z);arenaRoot.add(cliff);}
  for(let i=0;i<7;i++){const x=-28+i*9;box(arenaRoot,x,8,-20,2,1.1,34,0x3c4143);for(let z=-34;z<0;z+=5){const leg=box(arenaRoot,x,4,z,.6,8,.6,0x4d5050);}}
  for(const [x,z] of [[-20,-4],[20,5],[-10,28],[25,-27]]){const pile=new THREE.Mesh(new THREE.DodecahedronGeometry(4,1),mat(0xaaa093));pile.position.set(x,2,z);arenaRoot.add(pile);}
  const excavator=box(arenaRoot,0,2,-30,8,4,5,0xd79a32);box(arenaRoot,3,6,-30,1,8,1,0xd79a32);box(arenaRoot,7,9,-30,8,1,1,0xd79a32);
 }else if(name==="DISCORD"){
  const grid=new THREE.GridHelper(88,44,0x8b55ff,0x4c3a86);grid.position.y=.08;arenaRoot.add(grid);
  for(let i=0;i<28;i++){const a=i/28*Math.PI*2,r=25+(i%3)*7,x=Math.cos(a)*r,z=Math.sin(a)*r;const h=4+(i%5)*2;const cube=box(arenaRoot,x,h/2,z,2.5,h,2.5,i%2?0x5d45b7:0x286b9b);cube.rotation.y=i*.4;const orb=sphere(arenaRoot,x,h+2,z,.65,i%2?0xd95cff:0x36d8e8);}
  for(const [x,z] of [[-18,-18],[18,-18],[-18,18],[18,18]]){const portal=new THREE.Mesh(new THREE.TorusGeometry(4,.45,12,48),new THREE.MeshStandardMaterial({color:0x9d58ff,emissive:0x753bff,emissiveIntensity:2}));portal.position.set(x,5,z);arenaRoot.add(portal);}
  for(let i=0;i<90;i++){const s=sphere(arenaRoot,(Math.random()*84-42),(Math.random()*17+1),(Math.random()*84-42),.12,0x61e8ff);}
 }else{
  for(let i=0;i<22;i++){const a=i/22*Math.PI*2,x=Math.cos(a)*43,z=Math.sin(a)*43;const h=8+(i%4)*2;const rock=new THREE.Mesh(new THREE.ConeGeometry(4+(i%3),h,7),mat(0xb78a58));rock.position.set(x,h/2,z);arenaRoot.add(rock);}
  for(const [x,z] of [[-20,-16],[18,-22],[-24,20],[23,18]]){const rock=new THREE.Mesh(new THREE.ConeGeometry(6,13,7),mat(0xc69b69));rock.position.set(x,6,z);arenaRoot.add(rock);}
  for(let i=0;i<7;i++){const balloon=new THREE.Group();const x=-27+i*9,z=Math.sin(i*2)*18;const orb=new THREE.Mesh(new THREE.SphereGeometry(1.8,16,12),mat([0xc94b3b,0xe6c66a,0x4d7b91][i%3]));orb.scale.set(1,1.35,1);balloon.add(orb);const basket=box(balloon,0,-2.5,0,.8,.7,.8,0x765039);balloon.position.set(x,17+(i%3)*2,z);arenaRoot.add(balloon);}
  for(let i=0;i<12;i++){const x=-33+i*6;box(arenaRoot,x,.04,0,1.2,.08,30,0x9b7049);}
 }
}
 buildMap(mapName);
 remiGroup=new THREE.Group();sphere(remiGroup,0,1,0,.55,0x315b35);sphere(remiGroup,0,1.85,.1,.42,0xf1c49b);const cuk=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.95,4,8),mat(0x65c94b));cuk.position.set(.65,1.65,.2);cuk.rotation.z=-.8;remiGroup.add(cuk);scene.add(remiGroup);
 clock=new THREE.Clock();window.addEventListener("resize",resize3D);resize3D();renderer.domElement.addEventListener("pointerdown",e=>{renderer.domElement.setPointerCapture(e.pointerId);keys.drag=true;keys.mx=e.clientX;});renderer.domElement.addEventListener("pointerup",()=>keys.drag=false);renderer.domElement.addEventListener("pointermove",e=>{if(keys.drag){camYaw-=(e.clientX-keys.mx)*.006;keys.mx=e.clientX;}});
 renderer.domElement.tabIndex=0;renderer.domElement.style.outline="none";const movementKeys=["KeyW","KeyA","KeyS","KeyD","KeyE","Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"];const keyMap={w:"KeyW",a:"KeyA",s:"KeyS",d:"KeyD",e:"KeyE",arrowup:"ArrowUp",arrowdown:"ArrowDown",arrowleft:"ArrowLeft",arrowright:"ArrowRight"," ":"Space"};const setMoveKey=(e,on)=>{const code=movementKeys.includes(e.code)?e.code:keyMap[String(e.key||"").toLowerCase()];if(code){keys[code]=on;const d=$("input-debug");if(d&&on)d.textContent="KLAWIATURA OK: "+code+" • wysyłam ruch…";e.preventDefault();}};window.addEventListener("keydown",e=>setMoveKey(e,true),{capture:true});window.addEventListener("keyup",e=>setMoveKey(e,false),{capture:true});window.addEventListener("blur",()=>{for(const k of movementKeys)keys[k]=false;});renderer.domElement.addEventListener("click",()=>renderer.domElement.focus());requestAnimationFrame(()=>renderer.domElement.focus());
 inputTimer=setInterval(sendInput,33);animate();}
function resize3D(){if(!renderer)return;const w=renderer.domElement.clientWidth||innerWidth,h=renderer.domElement.clientHeight||w*.5625;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
$("fullscreen").onclick=async()=>{try{if(!document.fullscreenElement)await $("game").requestFullscreen();else await document.exitFullscreen();}catch(e){notice("Pełny ekran niedostępny w tej przeglądarce.");}};document.addEventListener("fullscreenchange",()=>{const on=!!document.fullscreenElement;$("fullscreen").textContent=on?"⛶ WYJDŹ Z PEŁNEGO EKRANU":"⛶ PEŁNY EKRAN";$("game").classList.toggle("is-fullscreen",on);requestAnimationFrame(resize3D);});
function sendInput(){if(!myId||!socket.connected)return;let x=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0),z=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);const c=Math.cos(camYaw),s=Math.sin(camYaw),wx=x*c+z*s,wz=-x*s+z*c;socket.emit("input",{x:wx,z:wz,left:wx<-.15,right:wx>.15,jump:!!keys.Space,use:!!keys.KeyE});const d=$("input-debug");if(d&&Math.abs(wx)+Math.abs(wz)>.01)d.textContent="KLAWIATURA OK • x="+wx.toFixed(2)+" z="+wz.toFixed(2)+" • "+(socket.connected?"SERWER POŁĄCZONY":"BRAK POŁĄCZENIA");}
function makeNameTag(name){
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
 const ctx=canvas.getContext("2d");ctx.fillStyle="rgba(8,10,16,.78)";ctx.strokeStyle="rgba(221,190,126,.95)";ctx.lineWidth=5;
 ctx.beginPath();ctx.roundRect(12,12,488,104,22);ctx.fill();ctx.stroke();
 ctx.font="700 48px Georgia,serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.shadowColor="#000";ctx.shadowBlur=8;ctx.fillStyle="#fff0cf";
 let label=String(name||"Gracz");while(ctx.measureText(label).width>440&&label.length>3)label=label.slice(0,-1);ctx.fillText(label,256,64);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));
 sprite.scale.set(3.2,.8,1);sprite.position.set(0,3.55,0);sprite.renderOrder=20;sprite.userData.label=String(name||"Gracz");return sprite;
}
function syncNameTag(g,name){
 const label=String(name||"Gracz"),old=g.userData.nameTag;if(old&&old.userData.label===label)return;
 if(old){g.remove(old);old.material.map?.dispose();old.material.dispose();}
 const tag=makeNameTag(label);g.add(tag);g.userData.nameTag=tag;
}
function syncGroup(map,id,create){let g=map.get(id);if(!g){g=create();map.set(id,g);scene.add(g);}return g;}
function animate(){requestAnimationFrame(animate);if(!renderer)return;const dt=Math.min(clock.getDelta(),.05),now=Date.now(),me=players.find(p=>p.id===myId);
 for(const p of players){const g=syncGroup(playerMeshes,p.id,()=>makeCharacter(skinColors[p.skin]||0x55c96b,p.skin));g.visible=p.alive;if(!p.alive)continue;g.scale.setScalar(p.id===myId?1.38:1.30);syncNameTag(g,p.name);const ud=g.userData;
  if(ud.renderX===null){ud.renderX=p.x;ud.renderZ=p.z;ud.targetX=p.x;ud.targetZ=p.z;}
  const targetDx=p.x-ud.targetX,targetDz=p.z-ud.targetZ;ud.targetX=p.x;ud.targetZ=p.z;
  const targetSpeed=Math.min(1,Math.hypot(targetDx,targetDz)*22);ud.animSpeed+=(targetSpeed-ud.animSpeed)*(1-Math.exp(-dt*7));
  const blend=1-Math.exp(-dt*13);ud.renderX+=(p.x-ud.renderX)*blend;ud.renderZ+=(p.z-ud.renderZ)*blend;
  const speed=ud.animSpeed,idle=Math.sin(now*.0018+(p.id.length||1))*.035;ud.walkPhase+=dt*(2.1+speed*9.5);
  const stride=Math.sin(ud.walkPhase),bounce=Math.abs(Math.sin(ud.walkPhase*2))*speed*.065;
  g.position.set(ud.renderX,(p.y||0)+bounce+idle,ud.renderZ);
  const targetRot=p.rotation||0;let rotDelta=((targetRot-g.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;g.rotation.y+=rotDelta*blend;
  g.rotation.z+=(THREE.MathUtils.clamp(-targetDx*2.0,-.16,.16)-g.rotation.z)*blend;g.rotation.x+=(-speed*.07-g.rotation.x)*blend;
  const swing=stride*(.9*speed)+Math.sin(now*.002+(p.id.length||1))*.045*(1-speed);
  ud.arms.forEach((a,i)=>{const side=i===0?1:-1;a.rotation.x+=(side*swing*.48-.04-a.rotation.x)*Math.min(1,dt*9);a.rotation.z+=(side*(.38+.10*speed)-a.rotation.z)*Math.min(1,dt*7);a.rotation.y+=(Math.sin(ud.walkPhase*.5+i)*.12*speed-a.rotation.y)*Math.min(1,dt*7);});
  ud.legs.forEach((l,i)=>{const target=(i===0?-1:1)*swing*1.22;l.rotation.x+=(target-l.rotation.x)*Math.min(1,dt*12);l.rotation.z+=((i===0?-.035:.035)-l.rotation.z)*Math.min(1,dt*5);});
  const squash=Math.sin(ud.walkPhase*2)*speed*.035;ud.body.scale.set(.72*(1-squash*.45),1.02*(1+squash),.64*(1-squash*.45));
  const invulnerable=p.invuln>now;if(ud.invulnState!==invulnerable){ud.invulnState=invulnerable;g.traverse(o=>{if(o.isMesh){o.material.transparent=invulnerable;o.material.opacity=invulnerable?.65:1;}});}
 }
 for(const [id,g] of playerMeshes)if(!players.some(p=>p.id===id)){scene.remove(g);playerMeshes.delete(id);}
 const active=new Set();for(const a of pickups){active.add(a.id);const g=syncGroup(pickupMeshes,a.id,()=>makePickup(a.type));g.position.set(a.x,.65+Math.sin(Date.now()/240+a.x)*.18,a.z);g.rotation.y+=dt*1.4;g.rotation.z=Math.sin(Date.now()/400+a.z)*.12;}
 for(const [id,g] of pickupMeshes)if(!active.has(id)){scene.remove(g);pickupMeshes.delete(id);}
 if(remi){remiGroup.visible=true;remiGroup.position.set(remi.x,0,remi.z);remiGroup.rotation.y=Math.sin(Date.now()/700)*.5;}else remiGroup.visible=false;
 if(me){const dir=new THREE.Vector3(Math.sin(camYaw),0,Math.cos(camYaw));const desired=new THREE.Vector3(me.x,0,me.z).addScaledVector(dir,-9.2).add(new THREE.Vector3(0,4.0,0));camera.position.lerp(desired,.12);const look=new THREE.Vector3(me.x,1.25,me.z).addScaledVector(dir,1.1);camera.lookAt(look);meGroup=playerMeshes.get(myId);}
 renderer.render(scene,camera);}
socket.on("connect",()=>{const d=$("input-debug");if(d)d.textContent="SERWER POŁĄCZONY • "+socket.id;});socket.on("disconnect",()=>{const d=$("input-debug");if(d)d.textContent="BRAK POŁĄCZENIA Z SERWEREM";});socket.on("state",s=>{players=s.players||[];pickups=s.pickups||[];remi=s.remi||null;mapName=s.map||"";const mapLabel=$("map-label");if(mapLabel)mapLabel.textContent="MAPA: "+mapName;const mapResult=$("map-result");if(mapResult&&mapName)mapResult.textContent="WYLOSOWANO: "+mapName;$("players").textContent=players.filter(p=>p.alive).length+" żyje / "+players.length;$("event").textContent=s.event||"Przetrwaj na arenie";const me=players.find(p=>p.id===myId);$("status").textContent=me?(me.alive?"GADŻET: "+(me.gadget||"BRAK")+" — E, aby użyć • BRAINROTY: "+me.brainrots+" • WYNIK: "+me.score:"💀 SKILL ISSUE — odpadłeś!"):"";if(micOn)for(const p of players)if(p.id!==myId&&!peers.has(p.id))makePeer(p.id,true);});
const peers=new Map();
async function makePeer(id,initiator){if(peers.has(id))return;const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});peers.set(id,pc);if(localStream)localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));pc.ontrack=e=>{let a=document.getElementById("audio-"+id);if(!a){a=document.createElement("audio");a.id="audio-"+id;a.autoplay=true;document.body.appendChild(a);}a.srcObject=e.streams[0];};pc.onicecandidate=e=>{if(e.candidate)socket.emit("voice-signal",{to:id,candidate:e.candidate});};if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);socket.emit("voice-signal",{to:id,description:pc.localDescription});}}
socket.on("voice-signal",async({from,description,candidate})=>{if(!micOn)return;if(!peers.has(from))await makePeer(from,false);const pc=peers.get(from);try{if(description){await pc.setRemoteDescription(description);if(description.type==="offer"){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("voice-signal",{to:from,description:pc.localDescription});}}if(candidate)await pc.addIceCandidate(candidate);}catch(e){console.warn(e);}});
$("mic").onclick=async()=>{if(micOn){localStream?.getTracks().forEach(t=>t.stop());localStream=null;micOn=false;for(const pc of peers.values())pc.close();peers.clear();$("mic").textContent="🎙 Włącz mikrofon";notice("Mikrofon wyłączony.");return;}try{localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});micOn=true;$("mic").textContent="🔴 Wyłącz mikrofon";for(const p of players)if(p.id!==myId)await makePeer(p.id,true);notice("Mikrofon działa!");}catch(e){notice("Brak dostępu do mikrofonu.");}};
