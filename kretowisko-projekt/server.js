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

function roomState(room) {
  return {
    code: room.code,
    round: room.round,
    event: room.event,
    players: [...room.players.values()].map(p => ({
      id:p.id, name:p.name, x:p.x, y:p.y, vx:p.vx, vy:p.vy,
      color:p.color, alive:p.alive, score:p.score, face:p.face
    }))
  };
}
function startRound(room) {
  room.round++;
  room.event = "Wszyscy na pokład! Nie spadnijcie!";
  room.eventUntil = Date.now()+5000;
  for (const p of room.players.values()) {
    p.x=rand(300,1300); p.y=180; p.vx=rand(-2,2); p.vy=0;
    p.alive=true; p.face=1;
  }
}
io.on("connection", socket => {
  socket.on("join", ({name, roomCode}, cb) => {
    name = String(name || "Kret").trim().slice(0,18) || "Kret";
    let room = rooms.get(String(roomCode||"").toUpperCase());
    if (!room && roomCode) return cb?.({error:"Nie znaleziono pokoju."});
    if (!room) {
      const c=code();
      room={code:c, players:new Map(), round:0, event:"Zbierz ekipę i przygotujcie się!", eventUntil:0, chaosAt:Date.now()+12000};
      rooms.set(c,room);
    }
    if (room.players.size>=20) return cb?.({error:"Pokój jest pełny (maks. 20 osób)."});
    const p={id:socket.id,name,x:rand(350,1250),y:180,vx:0,vy:0,color:`hsl(${Math.floor(rand(0,360))} 78% 62%)`,alive:true,score:0,face:1,input:{left:false,right:false,jump:false}};
    room.players.set(socket.id,p);
    socket.join(room.code); socket.data.room=room.code;
    cb?.({code:room.code,id:socket.id});
    io.to(room.code).emit("state",roomState(room));
    io.to(room.code).emit("notice",`${name} dołączył do ekipy!`);
  });
  socket.on("input", input => {
    const room=rooms.get(socket.data.room); const p=room?.players.get(socket.id);
    if (!p) return;
    p.input={left:!!input.left,right:!!input.right,jump:!!input.jump};
  });
  socket.on("voice-signal", ({to, description, candidate}) => {
    io.to(to).emit("voice-signal", {from:socket.id,description,candidate});
  });
  socket.on("disconnect", () => {
    const room=rooms.get(socket.data.room); if (!room) return;
    const p=room.players.get(socket.id);
    if (p) io.to(room.code).emit("notice",`${p.name} opuścił wyspę.`);
    room.players.delete(socket.id);
    if (!room.players.size) rooms.delete(room.code);
    else io.to(room.code).emit("state",roomState(room));
  });
});

setInterval(() => {
  const now=Date.now();
  for (const room of rooms.values()) {
    if (room.players.size && now>=room.chaosAt) {
      const events=[
        ["WIATR! Trzymajcie się czegoś!",-1],
        ["WYSPA ZAMIENIA SIĘ W LODOWISKO!",0],
        ["NISKIE GRAWITACJE! HOP HOP!",1],
        ["TRZĘSIENIE ZIEMI! BIEGAĆ!",2]
      ];
      const [msg,type]=events[Math.floor(Math.random()*events.length)];
      room.event=msg; room.eventType=type; room.eventUntil=now+6500; room.chaosAt=now+rand(10000,16000);
      io.to(room.code).emit("notice",msg);
    }
    for (const p of room.players.values()) {
      if (!p.alive) continue;
      const inp=p.input||{};
      const accel=room.eventType===0?0.12:0.48;
      if (inp.left) {p.vx-=accel;p.face=-1;}
      if (inp.right) {p.vx+=accel;p.face=1;}
      p.vx*=room.eventType===0?0.985:0.94;
      p.vx=Math.max(-8,Math.min(8,p.vx));
      if (inp.jump && p.y>=H-190) p.vy=-14;
      p.vy+=room.eventType===1?0.18:0.62;
      if (room.eventType===2) p.vx+=rand(-0.2,0.2);
      p.x+=p.vx; p.y+=p.vy;
      if (p.x<45){p.x=45;p.vx=Math.abs(p.vx)*0.7;}
      if (p.x>W-45){p.x=W-45;p.vx=-Math.abs(p.vx)*0.7;}
      if (p.y>H-190){p.y=H-190;p.vy=0;}
      if (p.y>H+100){p.alive=false;}
    }
    // Silly player-to-player bumping
    const ps=[...room.players.values()].filter(p=>p.alive);
    for(let i=0;i<ps.length;i++) for(let j=i+1;j<ps.length;j++){
      const a=ps[i],b=ps[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      if(d>0&&d<58){
        const force=(58-d)*0.055, nx=dx/d, ny=dy/d;
        a.vx-=nx*force; b.vx+=nx*force;
        a.vy-=ny*force; b.vy+=ny*force;
      }
    }
    if (room.eventUntil && now>room.eventUntil) {room.event="";room.eventType=-1;room.eventUntil=0;}
    io.to(room.code).emit("state",roomState(room));
  }
}, 33);

server.listen(process.env.PORT||3000,()=>console.log("Kretowisko działa na porcie "+(process.env.PORT||3000)));