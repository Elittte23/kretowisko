const express=require("express"),http=require("http"),crypto=require("crypto");
const {Server}=require("socket.io");
const app=express(),server=http.createServer(app),io=new Server(server,{cors:{origin:"*"}});
app.use(express.static("public"));
const rooms=new Map(),W=1600,rand=(a,b)=>Math.random()*(b-a)+a,code=()=>crypto.randomBytes(3).toString("hex").toUpperCase();
const platforms=[
{x:0,y:790,w:250,h:110,type:"ground"},{x:350,y:790,w:280,h:110,type:"ground"},{x:770,y:790,w:250,h:110,type:"ground"},{x:1160,y:790,w:440,h:110,type:"ground"},
{x:170,y:650,w:210,h:24,type:"roof"},{x:470,y:565,w:220,h:24,type:"roof"},{x:820,y:650,w:220,h:24,type:"roof"},{x:1120,y:540,w:240,h:24,type:"roof"},{x:1390,y:670,w:150,h:24,type:"roof"},{x:650,y:430,w:180,h:22,type:"ledge"},{x:1010,y:390,w:190,h:22,type:"ledge"}];
const gadgetTypes=["coconut","spring","shield","banana"];
const gadgetNames={coconut:"KOKOS",spring:"BAMBUSOWE SPRĘŻYNY",shield:"TARCZA Z LIŚCIA",banana:"SKÓRKA Z BANANA"};
function freshPlayer(id,name){return{id,name,x:rand(65,185),y:790,vx:0,vy:0,color:`hsl(${Math.floor(rand(0,360))} 78% 62%)`,alive:true,score:0,roundWins:0,face:1,grounded:false,input:{},jumpLock:false,useLock:false,gadget:null,shieldUntil:0};}
function roomState(r){return{code:r.code,round:r.round,event:r.event,eventType:r.eventType??-1,timeLeft:Math.max(0,Math.ceil((r.roundEnds-Date.now())/1000)),phase:r.phase,winner:r.winner||null,platforms,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,x:p.x,y:p.y,vx:p.vx,vy:p.vy,color:p.color,alive:p.alive,score:p.score,roundWins:p.roundWins,face:p.face,grounded:p.grounded,gadget:p.gadget,shield:p.shieldUntil>Date.now()})),pickups:r.pickups,traps:r.traps};}
function spawn(p,i=0){const s=[{x:95,y:790},{x:1450,y:790},{x:520,y:565},{x:900,y:650},{x:1190,y:540},{x:220,y:650}][i%6];Object.assign(p,{x:s.x,y:s.y,vx:0,vy:0,alive:true,grounded:false,jumpLock:false,useLock:false,gadget:null,shieldUntil:0});}
function resetPickups(r){const spots=[{x:290,y:755},{x:420,y:755},{x:280,y:615},{x:570,y:530},{x:900,y:615},{x:1190,y:505},{x:730,y:395},{x:1080,y:355}];r.pickups=spots.map((s,i)=>({id:i,x:s.x,y:s.y,type:gadgetTypes[i%4],taken:false}));r.traps=[];}
function startRound(r){r.round++;r.phase="playing";r.winner=null;r.roundEnds=Date.now()+90000;r.event="WYPRAWA DO DŻUNGLI! Zbieraj gadżety i przetrwaj!";r.eventType=-1;r.eventUntil=Date.now()+4500;r.chaosAt=Date.now()+12000;let i=0;for(const p of r.players.values())spawn(p,i++);resetPickups(r);}
function endRound(r,w){r.phase="results";r.winner=w?{id:w.id,name:w.name}:null;if(w){w.roundWins++;w.score+=5;r.event=`${w.name} zostaje królem buszu! +5 pkt`;}else r.event="KONIEC WYPRAWY! Nikt nie wygrał.";r.eventUntil=Date.now()+4500;r.nextRoundAt=Date.now()+6000;}
io.on("connection",s=>{
s.on("join",({name,roomCode},cb)=>{name=String(name||"Odkrywca").trim().slice(0,18)||"Odkrywca";let r=rooms.get(String(roomCode||"").toUpperCase());if(!r&&roomCode)return cb?.({error:"Nie znaleziono pokoju."});if(!r){const c=code();r={code:c,players:new Map(),round:0,event:"",eventType:-1,eventUntil:0,phase:"waiting",roundEnds:0,pickups:[],traps:[],chaosAt:Date.now()+12000};rooms.set(c,r);}if(r.players.size>=20)return cb?.({error:"Obóz jest pełny (maks. 20 osób)."});const p=freshPlayer(s.id,name);r.players.set(s.id,p);s.join(r.code);s.data.room=r.code;if(r.phase==="waiting"||(r.phase==="results"&&r.players.size===1))startRound(r);else spawn(p,r.players.size-1);cb?.({code:r.code,id:s.id});io.to(r.code).emit("state",roomState(r));io.to(r.code).emit("notice",`${name} dołącza do wyprawy!`);});
s.on("input",input=>{const r=rooms.get(s.data.room),p=r?.players.get(s.id);if(!p||!p.alive)return;p.input={left:!!input.left,right:!!input.right,jump:!!input.jump,use:!!input.use};});
s.on("voice-signal",({to,description,candidate})=>{const r=rooms.get(s.data.room);if(r?.players.has(to))io.to(to).emit("voice-signal",{from:s.id,description,candidate});});
s.on("disconnect",()=>{const r=rooms.get(s.data.room);if(!r)return;const p=r.players.get(s.id);if(p)io.to(r.code).emit("notice",`${p.name} wraca z dżungli.`);r.players.delete(s.id);if(!r.players.size)rooms.delete(r.code);else io.to(r.code).emit("state",roomState(r));});
});
setInterval(()=>{const now=Date.now();for(const r of rooms.values()){
if(r.phase==="waiting"&&r.players.size)startRound(r);if(r.phase==="results"&&now>=r.nextRoundAt&&r.players.size)startRound(r);
if(r.phase!=="playing"){io.to(r.code).emit("state",roomState(r));continue;}
if(now>=r.roundEnds){const a=[...r.players.values()].filter(p=>p.alive);endRound(r,a.length===1?a[0]:null);}
if(r.phase==="playing"&&now>=r.chaosAt){const ev=[["MONSUN! Ślisko jak na liściach!",0],["LEŚNY PODMUCH! Sterowanie odwrócone!",3],["LEKKA GRAWITACJA! WYSOKIE SKOKI!",1],["TRZĘSIENIE DŻUNGLI!",2]];const [msg,type]=ev[Math.floor(Math.random()*ev.length)];r.event=msg;r.eventType=type;r.eventUntil=now+6500;r.chaosAt=now+rand(12000,18000);io.to(r.code).emit("notice",msg);}
for(const p of r.players.values()){if(!p.alive)continue;const inp=p.input||{},reverse=r.eventType===3?-1:1,accel=r.eventType===0?.34:.52;
if(inp.left){p.vx-=accel*reverse;p.face=-reverse;}if(inp.right){p.vx+=accel*reverse;p.face=reverse;}p.vx*=r.eventType===0?.985:.91;p.vx=Math.max(-9,Math.min(9,p.vx));
if(inp.jump&&!p.jumpLock&&p.grounded){p.vy=r.eventType===1?-19:-14.5;p.grounded=false;p.jumpLock=true;}if(!inp.jump)p.jumpLock=false;p.vy+=r.eventType===1?.34:.68;if(r.eventType===2)p.vx+=rand(-.15,.15);
if(inp.use&&!p.useLock&&p.gadget){const g=p.gadget;p.gadget=null;p.useLock=true;
if(g==="spring"){p.vy=-23;p.grounded=false;p.vx+=p.face*3;io.to(r.code).emit("notice",`${p.name} odpala BAMBUSOWE SPRĘŻYNY!`);}
if(g==="shield"){p.shieldUntil=now+7000;io.to(r.code).emit("notice",`${p.name} chowa się za TARCZĄ Z LIŚCIA!`);}
if(g==="coconut"){const target=[...r.players.values()].filter(q=>q.id!==p.id&&q.alive&&q.shieldUntil<=now&&Math.abs(q.x-p.x)<430&&Math.abs(q.y-p.y)<100&&Math.sign(q.x-p.x)===p.face).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];if(target){if(target.shieldUntil>now){target.shieldUntil=0;io.to(r.code).emit("notice",`${target.name} blokuje kokosa tarczą!`);}else{target.vx+=p.face*13;target.vy=-7;}io.to(r.code).emit("notice",`${p.name} trafia ${target.name} KOKOSEM!`);}else io.to(r.code).emit("notice",`${p.name} rzuca kokosem w krzaki!`);}
if(g==="banana"){r.traps.push({id:crypto.randomBytes(4).toString("hex"),x:p.x+p.face*42,y:p.y,owner:p.id,expires:now+12000});io.to(r.code).emit("notice",`${p.name} rozkłada SKÓRKĘ Z BANANA!`);}
}if(!inp.use)p.useLock=false;
const oldY=p.y;p.x+=p.vx;p.y+=p.vy;p.grounded=false;if(p.vy>=0)for(const plat of platforms)if(p.x+19>plat.x&&p.x-19<plat.x+plat.w&&oldY<=plat.y&&p.y>=plat.y){p.y=plat.y;p.vy=0;p.grounded=true;}
if(p.x<22){p.x=22;p.vx=Math.abs(p.vx)*.55;}if(p.x>W-22){p.x=W-22;p.vx=-Math.abs(p.vx)*.55;}
const bossX=800+Math.sin(now/720)*430,bossY=720;if(Math.hypot(p.x-bossX,p.y-bossY)<66){if(p.shieldUntil>now){p.shieldUntil=0;p.vx=p.x<bossX?-12:12;p.vy=-8;}else{p.alive=false;p.score=Math.max(0,p.score-2);io.to(r.code).emit("notice",`${p.name} dostał GIGA BONK od LEŚNEGO STRAŻNIKA!`);}}
if(p.y>970){p.alive=false;p.score=Math.max(0,p.score-2);io.to(r.code).emit("notice",`${p.name} wpadł do bagna! -2 pkt`);}
for(const t of r.traps){if(t.owner!==p.id&&Math.hypot(p.x-t.x,p.y-t.y)<34){p.vx+=p.x<t.x?-11:11;p.vy=-9;t.expires=0;io.to(r.code).emit("notice",`${p.name} poślizgnął się na bananie!`);}}
for(const item of r.pickups)if(!item.taken&&!p.gadget&&Math.hypot(p.x-item.x,p.y-item.y)<38){item.taken=true;p.gadget=item.type;io.to(r.code).emit("notice",`${p.name} znajduje: ${gadgetNames[item.type]}! Naciśnij E.`);}
}
r.traps=r.traps.filter(t=>t.expires>now);const alive=[...r.players.values()].filter(p=>p.alive);if(alive.length<=1&&r.players.size>1&&r.phase==="playing")endRound(r,alive[0]||null);if(r.eventUntil&&now>r.eventUntil){r.event="";r.eventType=-1;r.eventUntil=0;}io.to(r.code).emit("state",roomState(r));
}},33);
server.listen(process.env.PORT||3000,()=>console.log("Dzieci z Buszu działają na porcie "+(process.env.PORT||3000)));
