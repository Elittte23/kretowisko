const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static("public"));

const rooms = new Map();
const W = 1600, H = 900;
const rand = (a,b) => Math.random()*(b-a)+a;
const code = () => crypto.randomBytes(3).toString("hex").toUpperCase();

// Platform coordinates are shared with the client renderer.
const platforms = [
  {x:0,y:790,w:250,h:110,type:"ground"},
  {x:350,y:790,w:280,h:110,type:"ground"},
  {x:770,y:790,w:250,h:110,type:"ground"},
  {x:1160,y:790,w:440,h:110,type:"ground"},
  {x:170,y:650,w:210,h:24,type:"roof"},
  {x:470,y:565,w:220,h:24,type:"roof"},
  {x:820,y:650,w:220,h:24,type:"roof"},
  {x:1120,y:540,w:240,h:24,type:"roof"},
  {x:1390,y:670,w:150,h:24,type:"roof"},
  {x:650,y:430,w:180,h:22,type:"ledge"},
  {x:1010,y:390,w:190,h:22,type:"ledge"}
];

function freshPlayer(id,name) {
  return {id,name,x:rand(65,185),y:760,vx:0,vy:0,color:`hsl(${Math.floor(rand(0,360))} 78% 62%)`,
    alive:true,score:0,roundWins:0,face:1,grounded:false,input:{left:false,right:false,jump:false},jumpLock:false};
}
function roomState(room) {
  return {
    code:room.code, round:room.round, event:room.event, eventType:room.eventType||-1,
    timeLeft:Math.max(0,Math.ceil((room.roundEnds-Date.now())/1000)),
    phase:room.phase, winner:room.winner||null,
    platforms,
    players:[...room.players.values()].map(p=>({id:p.id,name:p.name,x:p.x,y:p.y,vx:p.vx,vy:p.vy,color:p.color,alive:p.alive,score:p.score,roundWins:p.roundWins,face:p.face,grounded:p.grounded})),
    pickups:room.pickups
  };
}
function spawn(p,index=0) {
  const starts=[{x:95,y:790},{x:1450,y:790},{x:520,y:565},{x:900,y:650},{x:1190,y:540},{x:220,y:650}];
  const s=starts[index%starts.length];
  p.x=s.x; p.y=s.y; p.vx=rand(-1,1); p.vy=0; p.alive=true; p.grounded=false; p.jumpLock=false;
}
function resetPickups(room) {
  room.pickups=Array.from({length:10},(_,i)=>({id:i,x:120+((i*157+Math.floor(rand(0,80)))%1350),y:[735,610,525,500,620][i%5],taken:false}));
}
function startRound(room) {
  room.round++;
  room.phase="playing"; room.winner=null; room.roundEnds=Date.now()+90000;
  room.event="NOWA RUNDA! Zbieraj żetony i nie spadnij!";
  room.eventType=-1; room.eventUntil=Date.now()+4500;
  let i=0;
  for(const p of room.players.values()) spawn(p,i++);
  resetPickups(room);
}
function endRound(room,winner) {
  room.phase="results"; room.winner=winner?{id:winner.id,name:winner.name}:null;
  if(winner){winner.roundWins++;winner.score+=5;room.event=`${winner.name} wygrywa rundę! +5 pkt`;}
  else room.event="KONIEC CZASU! Nikt nie wygrał rundy.";
  room.eventUntil=Date.now()+4500;
  room.nextRoundAt=Date.now()+6000;
}
io.on("connection", socket => {
  socket.on("join", ({name,roomCode}, cb) => {
    name=String(name||"Kret").trim().slice(0,18)||"Kret";
    let room=rooms.get(String(roomCode||"").toUpperCase());
    if(!room&&roomCode)return cb?.({error:"Nie znaleziono pokoju."});
    if(!room){
      const c=code();
      room={code:c,players:new Map(),round:0,event:"",eventType:-1,eventUntil:0,phase:"waiting",roundEnds:0,pickups:[],chaosAt:Date.now()+12000};
      rooms.set(c,room);
    }
    if(room.players.size>=20)return cb?.({error:"Pokój jest pełny (maks. 20 osób)."});
    const p=freshPlayer(socket.id,name);
    room.players.set(socket.id,p);
    socket.join(room.code);socket.data.room=room.code;
    if(room.phase==="waiting"||room.phase==="results"&&room.players.size===1)startRound(room);
    else spawn(p,room.players.size-1);
    cb?.({code:room.code,id:socket.id});
    io.to(room.code).emit("state",roomState(room));
    io.to(room.code).emit("notice",`${name} dołączył do ekipy!`);
  });
  socket.on("input",input=>{
    const room=rooms.get(socket.data.room),p=room?.players.get(socket.id);
    if(!p||!p.alive)return;
    p.input={left:!!input.left,right:!!input.right,jump:!!input.jump};
  });
  socket.on("voice-signal",({to,description,candidate})=>{
    const room=rooms.get(socket.data.room);
    if(room?.players.has(to))io.to(to).emit("voice-signal",{from:socket.id,description,candidate});
  });
  socket.on("disconnect",()=>{
    const room=rooms.get(socket.data.room);if(!room)return;
    const p=room.players.get(socket.id);
    if(p)io.to(room.code).emit("notice",`${p.name} opuścił wyspę.`);
    room.players.delete(socket.id);
    if(!room.players.size)rooms.delete(room.code);
    else io.to(room.code).emit("state",roomState(room));
  });
});

setInterval(()=>{
  const now=Date.now();
  for(const room of rooms.values()){
    if(room.phase==="waiting"&&room.players.size)startRound(room);
    if(room.phase==="results"&&now>=room.nextRoundAt&&room.players.size)startRound(room);
    if(room.phase!=="playing"){
      io.to(room.code).emit("state",roomState(room));continue;
    }
    if(now>=room.roundEnds){ 
      const alive=[...room.players.values()].filter(p=>p.alive);
      endRound(room,alive.length===1?alive[0]:null);
    }
    if(room.phase==="playing"&&now>=room.chaosAt){
      const events=[
        ["WIATR! Sterowanie jest odwrócone!",3],
        ["LODOWISKO! Uważaj na poślizg!",0],
        ["NISKA GRAWITACJA! WYSOKIE SKOKI!",1],
        ["TRZĘSIENIE! Wszystko się buja!",2]
      ];
      const [msg,type]=events[Math.floor(Math.random()*events.length)];
      room.event=msg;room.eventType=type;room.eventUntil=now+6500;room.chaosAt=now+rand(12000,18000);
      io.to(room.code).emit("notice",msg);
    }
    for(const p of room.players.values()){
      if(!p.alive)continue;
      const inp=p.input||{};
      const reverse=room.eventType===3?-1:1;
      const accel=room.eventType===0?0.34:0.52;
      if(inp.left){p.vx-=accel*reverse;p.face=-reverse;}
      if(inp.right){p.vx+=accel*reverse;p.face=reverse;}
      p.vx*=room.eventType===0?0.985:0.91;
      p.vx=Math.max(-9,Math.min(9,p.vx));
      if(inp.jump&&!p.jumpLock&&p.grounded){p.vy=room.eventType===1?-19:-14.5;p.grounded=false;p.jumpLock=true;}
      if(!inp.jump)p.jumpLock=false;
      p.vy+=room.eventType===1?0.34:0.68;
      if(room.eventType===2){p.vx+=rand(-0.15,0.15);}
      const oldY=p.y;
      p.x+=p.vx;p.y+=p.vy;p.grounded=false;
      // Land on platforms when crossing their top while falling.
      if(p.vy>=0){
        for(const plat of platforms){
          if(p.x+19>plat.x&&p.x-19<plat.x+plat.w&&oldY<=plat.y&&p.y>=plat.y){
            p.y=plat.y;p.vy=0;p.grounded=true;
          }
        }
      }
      if(p.x<22){p.x=22;p.vx=Math.abs(p.vx)*0.55;}
      if(p.x>W-22){p.x=W-22;p.vx=-Math.abs(p.vx)*0.55;}
      // Rotating street sweeper: a moving meme-boss patrolling the lower city.
      const bossX=800+Math.sin(now/720)*430,bossY=720;
      if(Math.hypot(p.x-bossX,p.y-bossY)<66){p.alive=false;p.score=Math.max(0,p.score-2);io.to(room.code).emit("notice",`${p.name} dostał od KRETA GIGA BONK!`);}
      if(p.y>970){p.alive=false;p.score=Math.max(0,p.score-2);io.to(room.code).emit("notice",`${p.name} spadł w przepaść! -2 pkt`);}
      // Collectible golden brainrot tokens.
      for(const token of room.pickups){
        if(!token.taken&&Math.hypot(p.x-token.x,p.y-token.y)<38){
          token.taken=true;p.score+=1;io.to(room.code).emit("notice",`${p.name} zgarnia żeton! +1 pkt`);
        }
      }
    }
    const alive=[...room.players.values()].filter(p=>p.alive);
    if(alive.length<=1&&room.players.size>1&&room.phase==="playing")endRound(room,alive[0]||null);
    if(room.eventUntil&&now>room.eventUntil){room.event="";room.eventType=-1;room.eventUntil=0;}
    io.to(room.code).emit("state",roomState(room));
  }
},33);

server.listen(process.env.PORT||3000,()=>console.log("Kretowisko działa na porcie "+(process.env.PORT||3000)));
