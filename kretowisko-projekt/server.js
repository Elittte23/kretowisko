const express=require("express");
const http=require("http");
const {Server}=require("socket.io");
const crypto=require("crypto");
const app=express(),server=http.createServer(app),io=new Server(server,{cors:{origin:"*"}});
app.use(express.static("public"));
const rooms=new Map(),rand=(a,b)=>Math.random()*(b-a)+a,code=()=>crypto.randomBytes(3).toString("hex").toUpperCase();
const SKINS={jungle:"#55c96b",lava:"#ff704f",ice:"#75d9ff",royal:"#b58aff",banana:"#ffe05b",shadow:"#343849"};
const MAPS=["KATOWICE","ŁÓDŹ","SKAWICA","BOBROWNIKI","DISCORD","TURKEY"];
const CLASSES=["Wojownik","Zwiadowca","Alchemik","Troll"];
function randomSpawn(r,excludeId=null,used=[]){for(let n=0;n<500;n++){const a=Math.random()*Math.PI*2,d=10+Math.random()*33,x=Math.cos(a)*d,z=Math.sin(a)*d;const crowded=[...r.players.values()].some(p=>p.id!==excludeId&&Math.hypot(x-p.x,z-p.z)<8);const reused=used.some(p=>Math.hypot(x-p.x,z-p.z)<9);if(!crowded&&!reused)return{x,z};}return{x:rand(-35,35),z:rand(-35,35)};}
function makePickups(){return Array.from({length:5},(_,i)=>({id:crypto.randomUUID(),x:rand(-34,34),z:rand(-34,34),type:["DASH","SPRING","SHIELD","BRAINROT"][i%4]}));}
function state(r){return{code:r.code,round:r.round,event:r.event,winner:r.winner,map:r.map,remi:r.remi,pickups:r.pickups,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,rotation:p.rotation,color:p.color,skin:p.skin,playerClass:p.playerClass,alive:p.alive,score:p.score,brainrots:p.brainrots,gadget:p.gadget,invuln:p.invuln}))};}
function startRound(r){r.round++;r.winner="";r.event="RUNDA "+r.round+" — PRZETRWAJ NA ARENIE!";r.pickups=makePickups();r.boss=null;r.remi={x:0,z:15,phase:0,next:Date.now()+2600};const usedSpawns=[];for(const p of r.players.values()){const spawn=randomSpawn(r,p.id,usedSpawns);usedSpawns.push(spawn);p.x=spawn.x;p.z=spawn.z;p.rotation=Math.random()*Math.PI*2;p.alive=true;p.gadget="";p.brainrots=0;p.invuln=Date.now()+1000;p.boostUntil=0;p.input={};}r.nextRoundAt=0;}
function eliminate(r,p,why){if(!p.alive)return;p.alive=false;io.to(r.code).emit("notice",p.name+" odpada! "+why);}
io.on("connection",s=>{
 s.on("join",({name,roomCode,skin,playerClass},cb)=>{name=String(name||"Kret").trim().slice(0,18)||"Kret";let r=rooms.get(String(roomCode||"").toUpperCase());if(!r&&roomCode)return cb?.({error:"Nie znaleziono pokoju."});if(!r){const c=code();r={code:c,players:new Map(),round:0,map:MAPS[Math.floor(Math.random()*MAPS.length)],remi:null,pickups:[],event:"Zbierz ekipę. Arena zaraz rusza!",winner:"",nextRoundAt:0,chaosAt:Date.now()+9000,pickupAt:Date.now()+5000};rooms.set(c,r);}if(r.players.size>=20)return cb?.({error:"Pokój jest pełny (maks. 20 osób)."});const spawn=randomSpawn(r);const p={id:s.id,name,x:spawn.x,z:spawn.z,rotation:0,color:SKINS[skin]||SKINS.jungle,skin:Object.keys(SKINS).includes(skin)?skin:"jungle",playerClass:CLASSES.includes(playerClass)?playerClass:"Wojownik",alive:true,score:0,brainrots:0,gadget:"",invuln:Date.now()+1500,input:{}};r.players.set(s.id,p);if(r.round===0)startRound(r);s.join(r.code);s.data.room=r.code;cb?.({code:r.code,id:s.id,map:r.map});io.to(r.code).emit("state",state(r));io.to(r.code).emit("notice",name+" dołączył do ekipy!");});
 s.on("input",v=>{const r=rooms.get(s.data.room),p=r?.players.get(s.id);if(!p||!p.alive)return;let x=Number(v.x)||0,z=Number(v.z)||0;if(!x&&!z){x=(v.right?1:0)-(v.left?1:0);z=(v.down?1:0)-(v.up?1:0);}const len=Math.hypot(x,z)||1;p.input={x:Math.max(-1,Math.min(1,x/Math.max(1,len))),z:Math.max(-1,Math.min(1,z/Math.max(1,len))),use:!!v.use};});
 s.on("voice-signal",({to,description,candidate})=>io.to(to).emit("voice-signal",{from:s.id,description,candidate}));
 s.on("disconnect",()=>{const r=rooms.get(s.data.room);if(!r)return;const p=r.players.get(s.id);if(p)io.to(r.code).emit("notice",p.name+" opuścił arenę.");r.players.delete(s.id);if(!r.players.size)rooms.delete(r.code);else io.to(r.code).emit("state",state(r));});
});
setInterval(()=>{const now=Date.now();for(const r of rooms.values()){if(r.nextRoundAt&&now>=r.nextRoundAt)startRound(r);if(now>=r.chaosAt){r.event=["MGŁA! TRZYMAJ SIĘ EKIPY!","SZAŁ DŻUNGLI!","ARENA PRZYSPIESZA!","REMIEGO PONIOSŁO!"][Math.floor(Math.random()*4)];r.chaosAt=now+rand(12000,18000);io.to(r.code).emit("notice",r.event);}
 for(const p of r.players.values()){if(!p.alive)continue;const i=p.input||{},speed= p.boostUntil>now?0.34:0.19;p.x+=i.x*speed*1.7;p.z+=i.z*speed*1.7;if(Math.hypot(i.x,i.z)>.1)p.rotation=Math.atan2(i.x,i.z);p.x=Math.max(-57,Math.min(57,p.x));p.z=Math.max(-57,Math.min(57,p.z));if(i.use&&!p.prevUse&&p.gadget){if(p.gadget==="DASH")p.boostUntil=now+1500;if(p.gadget==="SPRING")p.boostUntil=now+3200;if(p.gadget==="SHIELD")p.invuln=now+2600;p.gadget="";}p.prevUse=i.use;
 for(const o of [{x:-13,z:-5,r:3},{x:13,z:-5,r:3},{x:-28,z:18,r:2.4},{x:28,z:18,r:2.4},{x:0,z:-31,r:4}]){const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz);if(d<o.r+0.7){p.x=o.x+dx/(d||1)*(o.r+0.8);p.z=o.z+dz/(d||1)*(o.r+0.8);}}
 if(Math.abs(p.x)>56||Math.abs(p.z)>56)eliminate(r,p,"wyszedłeś poza arenę.");
 for(let k=r.pickups.length-1;k>=0;k--){const a=r.pickups[k];if(Math.hypot(p.x-a.x,p.z-a.z)<1.8){if(a.type==="BRAINROT"){p.brainrots++;io.to(r.code).emit("notice",p.name+" zgarnia brainrota!");}else{p.gadget=a.type;io.to(r.code).emit("notice",p.name+" podnosi "+a.type+"!");}r.pickups.splice(k,1);}}
 }
 if(r.pickups.length<4&&now>r.pickupAt){r.pickups.push(...makePickups());r.pickupAt=now+6500;io.to(r.code).emit("notice","NOWY ZRZUT GADŻETÓW!");}

 if(r.remi){const m=r.remi;m.phase+=.08;m.x=Math.sin(now/1700)*30;m.z=13+Math.cos(now/2200)*5;if(now>m.next){m.next=now+3000;for(const p of r.players.values())if(p.alive&&Math.hypot(p.x-m.x,p.z-m.z)<4&&now>(p.invuln||0)){p.x+=Math.sign(p.x-m.x||1)*5;p.z+=4;p.invuln=now+900;io.to(r.code).emit("notice","REMI: OGÓRKOWY ZAMACH!");}}}
 const alive=[...r.players.values()].filter(p=>p.alive);if(r.players.size>=2&&alive.length===1&&!r.nextRoundAt){alive[0].score++;r.winner=alive[0].name;r.event="🏆 "+r.winner+" WYGRYWA!";r.nextRoundAt=now+5500;io.to(r.code).emit("notice",r.event);}else if(r.players.size&&alive.length===0&&!r.nextRoundAt){r.event="WSZYSCY ODPADLI. TOTALNY SKILL ISSUE.";r.nextRoundAt=now+4000;}io.to(r.code).emit("state",state(r));}},33);
server.listen(process.env.PORT||3000,()=>console.log("Kretowisko 3D działa na porcie "+(process.env.PORT||3000)));
