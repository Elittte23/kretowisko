const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
app.use(express.static("public"));

const rooms = new Map();
const W = 1600, H = 900, FLOOR = 700;
const rand = (a,b) => Math.random()*(b-a)+a;
const code = () => crypto.randomBytes(3).toString("hex").toUpperCase();

function makePickups() {
  return [
    {id:crypto.randomUUID(),x:rand(250,1350),y:635,type:["DASH","SPRING","SHIELD"][Math.floor(rand(0,3))]},
    {id:crypto.randomUUID(),x:rand(250,1350),y:635,type:"BRAINROT"},
    {id:crypto.randomUUID(),x:rand(250,1350),y:635,type:"BRAINROT"}
  ];
}
function roomState(room) {
  return {
    code: room.code, round: room.round, event: room.event, winner: room.winner, boss: room.boss,
    pickups: room.pickups, hazards: room.hazards,
    players: [...room.players.values()].map(p => ({
      id:p.id,name:p.name,x:p.x,y:p.y,vx:p.vx,vy:p.vy,color:p.color,
      alive:p.alive,score:p.score,brainrots:p.brainrots,face:p.face,gadget:p.gadget
    }))
  };
}
function startRound(room) {
  room.round++;
  room.winner = "";
  room.event = "RUNDA " + room.round + " — NIE DAJ SIĘ WYELIMINOWAĆ!";
  room.eventUntil = Date.now()+3500;
  room.eventType = -1;
  room.pickups = makePickups();
  room.boss = {x:800,y:610,vx:3,phase:0,hp:100,attackAt:Date.now()+2200,target:""};
  for (const p of room.players.values()) {
    p.x=rand(350,1250); p.y=FLOOR-34; p.vx=rand(-1,1); p.vy=0;
    p.alive=true; p.face=1; p.gadget=""; p.brainrots=0; p.prevUse=false;
    p.input={left:false,right:false,jump:false,use:false};
    p.invuln=Date.now()+700;
  }
  room.nextRoundAt=0;
}
function eliminate(room,p,reason) {
  if(!p.alive)return;
  p.alive=false;p.vx=0;p.vy=0;
  io.to(room.code).emit("notice",p.name+" wypada z gry! "+reason);
}
io.on("connection", socket => {
  socket.on("join", ({name, roomCode}, cb) => {
    name=String(name||"Kret").trim().slice(0,18)||"Kret";
    let room=rooms.get(String(roomCode||"").toUpperCase());
    if(!room&&roomCode)return cb?.({error:"Nie znaleziono pokoju."});
    if(!room){
      const c=code();
      room={code:c,players:new Map(),round:0,boss:{x:800,y:610,vx:3,phase:0,hp:100,attackAt:Date.now()+2200,target:""},event:"Zbierz ekipę. Wyspa nie wybacza.",eventUntil:0,chaosAt:Date.now()+9000,eventType:-1,pickups:[],hazards:[{x:800,y:650,r:22,phase:0}],winner:"",nextRoundAt:0};
      rooms.set(c,room);
    }
    if(room.players.size>=20)return cb?.({error:"Pokój jest pełny (maks. 20 osób)."});
    const p={id:socket.id,name,x:rand(350,1250),y:FLOOR-34,vx:0,vy:0,color:`hsl(${Math.floor(rand(0,360))} 78% 62%)`,alive:true,score:0,brainrots:0,face:1,gadget:"",input:{},invuln:Date.now()+1500};
    room.players.set(socket.id,p);
    if(room.round===0)startRound(room);
    socket.join(room.code);socket.data.room=room.code;
    cb?.({code:room.code,id:socket.id});
    io.to(room.code).emit("state",roomState(room));
    io.to(room.code).emit("notice",name+" dołączył do ekipy!");
  });
  socket.on("input",input=>{
    const room=rooms.get(socket.data.room),p=room?.players.get(socket.id);
    if(!p||!p.alive)return;
    p.input={left:!!input.left,right:!!input.right,jump:!!input.jump,use:!!input.use};
  });
  socket.on("voice-signal",({to,description,candidate})=>io.to(to).emit("voice-signal",{from:socket.id,description,candidate}));
  socket.on("disconnect",()=>{
    const room=rooms.get(socket.data.room);if(!room)return;
    const p=room.players.get(socket.id);if(p)io.to(room.code).emit("notice",p.name+" opuścił wyspę.");
    room.players.delete(socket.id);
    if(!room.players.size)rooms.delete(room.code);else io.to(room.code).emit("state",roomState(room));
  });
});

setInterval(()=>{
  const now=Date.now();
  for(const room of rooms.values()){
    if(room.nextRoundAt&&now>=room.nextRoundAt)startRound(room);
    if(room.players.size&&now>=room.chaosAt){
      const events=[["WIATR! UWAŻAJ NA KRAWĘDŹ!",-1],["LODOWISKO! ŚLISKO JAK NA BANANIE!",0],["NISKA GRAWITACJA!",1],["TRZĘSIENIE WYSPY!",2]];
      const [msg,type]=events[Math.floor(Math.random()*events.length)];
      room.event=msg;room.eventType=type;room.eventUntil=now+6500;room.chaosAt=now+rand(10000,16000);
      io.to(room.code).emit("notice",msg);
    }
    for(const p of room.players.values()){
      if(!p.alive)continue;
      const inp=p.input||{},ice=room.eventType===0;
      const accel=ice?0.20:0.48;
      if(inp.left){p.vx-=accel;p.face=-1;}if(inp.right){p.vx+=accel;p.face=1;}
      p.vx*=ice?0.985:0.93;p.vx=Math.max(-9,Math.min(9,p.vx));
      const grounded=p.y>=FLOOR-34&&p.vy>=0;
      if(inp.jump&&grounded){p.vy=room.eventType===1?-17:-14;}
      if(inp.use&&!p.prevUse&&p.gadget){
        if(p.gadget==="DASH"){p.vx=p.face*19;p.invuln=now+350;}
        if(p.gadget==="SPRING")p.vy=-23;
        if(p.gadget==="SHIELD")p.invuln=now+2500;
        p.gadget="";
      }
      p.prevUse=!!inp.use;
      p.vy+=room.eventType===1?0.32:0.68;
      if(room.eventType===2)p.vx+=rand(-0.18,0.18);
      p.x+=p.vx;p.y+=p.vy;
      if(p.y>770||p.x<-55||p.x>W+55)eliminate(room,p,"SKILL ISSUE 💀");
      // Main island collision; edges are real danger.
      if(p.alive&&p.y>=FLOOR-34&&p.x>220&&p.x<1380){p.y=FLOOR-34;p.vy=0;}
      // Crates and the spinning sweeper knock players away.
      for(const x of [520,1080]){
        if(p.alive&&Math.abs(p.x-x)<58&&p.y>FLOOR-115&&p.y<FLOOR+5&&now>(p.invuln||0)){
          p.vx+=(p.x<x?-8:8);p.vy=-7;
        }
      }
      const hz=room.hazards[0];hz.phase+=0.09;
      const hx=hz.x+Math.cos(hz.phase)*390;
      if(p.alive&&now>(p.invuln||0)&&Math.abs(p.x-hx)<48&&Math.abs(p.y-650)<52){p.vx+=(p.x<hx?-9:9);p.vy=-9;}
      if(p.alive)for(let i=room.pickups.length-1;i>=0;i--){
        const item=room.pickups[i];
        if(Math.hypot(p.x-item.x,p.y-item.y)<78){if(item.type==="BRAINROT"){p.brainrots++;io.to(room.code).emit("notice",p.name+" zgarnia brainrota! Łącznie: "+p.brainrots);}else{p.gadget=item.type;io.to(room.code).emit("notice",p.name+" zgarnia gadżet: "+item.type+"!");}room.pickups.splice(i,1);}
      }
    }
    // BIG BEN: wielki kreskówkowy goryl, który szarżuje i odrzuca graczy.
    if(room.boss){
      const b=room.boss;b.phase+=0.08;
      if(now>=b.attackAt){
        const targets=[...room.players.values()].filter(p=>p.alive);
        if(targets.length){const target=targets[Math.floor(Math.random()*targets.length)];b.target=target.id;b.vx=Math.sign(target.x-b.x)*14;b.attackAt=now+2600;}
        else b.attackAt=now+1000;
      }
      b.x+=b.vx;
      if(b.x<250||b.x>1350){b.vx*=-1;b.x=Math.max(250,Math.min(1350,b.x));}
      b.vx*=0.985;
      for(const p of room.players.values()){
        if(!p.alive||now<(p.invuln||0))continue;
        if(Math.hypot(p.x-b.x,p.y-(b.y-15))<88){
          if(p.gadget==="SHIELD"){p.gadget="";p.invuln=now+1300;io.to(room.code).emit("notice",p.name+" odbija atak BIG BENA tarczą!");}
          else {p.vx+=(p.x<b.x?-15:15);p.vy=-13;p.invuln=now+850;io.to(room.code).emit("notice","BIG BEN robi BONK! "+p.name+" leci!");}
        }
      }
    }
    const alive=[...room.players.values()].filter(p=>p.alive);
    if(room.players.size>=2&&alive.length===1&&!room.nextRoundAt){
      const champ=alive[0];champ.score++;room.winner=champ.name;
      room.event="🏆 "+champ.name+" WYGRYWA RUNDĘ!";room.eventUntil=now+5000;room.nextRoundAt=now+5500;
      io.to(room.code).emit("notice","🏆 "+champ.name+" wygrywa! Następna runda za chwilę.");
    }else if(room.players.size>0&&alive.length===0&&!room.nextRoundAt){
      room.event="WSZYSCY ODPADLI. TOTALNY SKILL ISSUE.";room.nextRoundAt=now+4000;
    }
    if(room.eventUntil&&now>room.eventUntil){room.event="";room.eventType=-1;room.eventUntil=0;}
    io.to(room.code).emit("state",roomState(room));
  }
},33);

server.listen(process.env.PORT||3000,()=>console.log("Kretowisko działa na porcie "+(process.env.PORT||3000)));
