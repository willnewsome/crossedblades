const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

// Game constants
const STARTING_HP = 15;
const MAX_MOMENTUM = 3;

// Room storage
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function createPlayer(name) {
  return {
    name: name,
    hp: STARTING_HP,
    momentum: 0,
    move: null,
    ready: false
  };
}

function resolveRound(room) {
  const game = rooms.get(room);
  const [id1, id2] = Object.keys(game.players);
  const p1 = game.players[id1];
  const p2 = game.players[id2];
  const m1 = p1.move;
  const m2 = p2.move;
  
  let effects = [];
  
  // Store original momentum for thrust damage calculation
  const p1OrigMom = p1.momentum;
  const p2OrigMom = p2.momentum;
  
  // Resolve P1's move
  if (m1 === 'strike') {
    if (m2 === 'parry') {
      p1.hp -= 2;
      p2.momentum = Math.min(MAX_MOMENTUM, p2.momentum + 2);
      effects.push({ type: 'blocked', player: p1.name, move: 'Strike' });
      effects.push({ type: 'damage', player: p1.name, amount: 2, source: 'counter-damage' });
      effects.push({ type: 'momentum', player: p2.name, amount: 2 });
    } else {
      p2.hp -= 3;
      p1.momentum = Math.min(MAX_MOMENTUM, p1.momentum + 1);
      effects.push({ type: 'damage', player: p2.name, amount: 3, source: 'Strike' });
      effects.push({ type: 'momentum', player: p1.name, amount: 1 });
    }
  } else if (m1 === 'thrust' && p1OrigMom > 0) {
    const thrustDamage = 3 + p1OrigMom;
    if (m2 === 'sidestep') {
      p2.momentum = Math.min(MAX_MOMENTUM, p2.momentum + 2);
      effects.push({ type: 'dodged', player: p1.name, move: 'Thrust' });
      effects.push({ type: 'momentum', player: p2.name, amount: 2 });
    } else {
      p2.hp -= thrustDamage;
      effects.push({ type: 'damage', player: p2.name, amount: thrustDamage, source: 'Thrust' });
    }
    p1.momentum = 0;
    effects.push({ type: 'reset', player: p1.name });
  } else if (m1 === 'feint') {
    if (m2 === 'parry' || m2 === 'sidestep') {
      p2.hp -= 4;
      p1.momentum = Math.min(MAX_MOMENTUM, p1.momentum + 1);
      effects.push({ type: 'damage', player: p2.name, amount: 4, source: 'Feint' });
      effects.push({ type: 'momentum', player: p1.name, amount: 1 });
    }
  } else if (m1 === 'sidestep') {
    if (m2 !== 'thrust' && m2 !== 'strike') {
      p1.momentum = Math.max(0, p1.momentum - 1);
      effects.push({ type: 'momentum_loss', player: p1.name, amount: 1 });
    }
  }
  
  // Resolve P2's move
  if (m2 === 'strike') {
    if (m1 === 'parry') {
      p2.hp -= 2;
      p1.momentum = Math.min(MAX_MOMENTUM, p1.momentum + 2);
      effects.push({ type: 'blocked', player: p2.name, move: 'Strike' });
      effects.push({ type: 'damage', player: p2.name, amount: 2, source: 'counter-damage' });
      effects.push({ type: 'momentum', player: p1.name, amount: 2 });
    } else {
      p1.hp -= 3;
      p2.momentum = Math.min(MAX_MOMENTUM, p2.momentum + 1);
      effects.push({ type: 'damage', player: p1.name, amount: 3, source: 'Strike' });
      effects.push({ type: 'momentum', player: p2.name, amount: 1 });
    }
  } else if (m2 === 'thrust' && p2OrigMom > 0) {
    const thrustDamage = 3 + p2OrigMom;
    if (m1 === 'sidestep') {
      p1.momentum = Math.min(MAX_MOMENTUM, p1.momentum + 2);
      effects.push({ type: 'dodged', player: p2.name, move: 'Thrust' });
      effects.push({ type: 'momentum', player: p1.name, amount: 2 });
    } else {
      p1.hp -= thrustDamage;
      effects.push({ type: 'damage', player: p1.name, amount: thrustDamage, source: 'Thrust' });
    }
    p2.momentum = 0;
    effects.push({ type: 'reset', player: p2.name });
  } else if (m2 === 'feint') {
    if (m1 === 'parry' || m1 === 'sidestep') {
      p1.hp -= 4;
      p2.momentum = Math.min(MAX_MOMENTUM, p2.momentum + 1);
      effects.push({ type: 'damage', player: p1.name, amount: 4, source: 'Feint' });
      effects.push({ type: 'momentum', player: p2.name, amount: 1 });
    }
  } else if (m2 === 'sidestep') {
    if (m1 !== 'thrust' && m1 !== 'strike') {
      p2.momentum = Math.max(0, p2.momentum - 1);
      effects.push({ type: 'momentum_loss', player: p2.name, amount: 1 });
    }
  }
  
  // Build result
  const result = {
    turn: game.turn,
    moves: {
      [id1]: m1,
      [id2]: m2
    },
    effects: effects,
    states: {
      [id1]: { hp: p1.hp, momentum: p1.momentum, name: p1.name },
      [id2]: { hp: p2.hp, momentum: p2.momentum, name: p2.name }
    },
    gameOver: p1.hp <= 0 || p2.hp <= 0
  };
  
  if (result.gameOver) {
    if (p1.hp <= 0 && p2.hp <= 0) {
      result.winner = null;
      result.winnerName = null;
    } else if (p1.hp <= 0) {
      result.winner = id2;
      result.winnerName = p2.name;
    } else {
      result.winner = id1;
      result.winnerName = p1.name;
    }
  }
  
  // Reset for next round
  p1.move = null;
  p2.move = null;
  p1.ready = false;
  p2.ready = false;
  game.turn++;
  
  return result;
}

io.on('connection', (socket) => {
  console.log('Connected:', socket.id);
  
  socket.on('createRoom', (playerName) => {
    let roomCode = generateRoomCode();
    while (rooms.has(roomCode)) {
      roomCode = generateRoomCode();
    }
    
    const game = {
      players: { [socket.id]: createPlayer(playerName || 'Duelist') },
      turn: 1,
      started: false
    };
    
    rooms.set(roomCode, game);
    socket.join(roomCode);
    socket.roomCode = roomCode;
    socket.emit('roomCreated', { roomCode, playerId: socket.id });
    console.log(`Room ${roomCode} created by ${playerName}`);
  });
  
  socket.on('joinRoom', ({ roomCode, playerName }) => {
    roomCode = roomCode.toUpperCase().trim();
    
    if (!rooms.has(roomCode)) {
      socket.emit('error', 'Room not found');
      return;
    }
    
    const game = rooms.get(roomCode);
    
    if (Object.keys(game.players).length >= 2) {
      socket.emit('error', 'Room is full');
      return;
    }
    
    game.players[socket.id] = createPlayer(playerName || 'Duelist');
    socket.join(roomCode);
    socket.roomCode = roomCode;
    game.started = true;
    
    // Send game start to both players
    const playerIds = Object.keys(game.players);
    const gameState = {
      turn: game.turn,
      players: {}
    };
    
    playerIds.forEach(id => {
      gameState.players[id] = {
        name: game.players[id].name,
        hp: game.players[id].hp,
        momentum: game.players[id].momentum
      };
    });
    
    io.to(roomCode).emit('gameStart', gameState);
    console.log(`${playerName} joined room ${roomCode}`);
  });
  
  socket.on('submitMove', (move) => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms.has(roomCode)) return;
    
    const game = rooms.get(roomCode);
    const player = game.players[socket.id];
    if (!player) return;
    
    // Validate move
    const validMoves = ['strike', 'thrust', 'parry', 'sidestep', 'feint'];
    if (!validMoves.includes(move)) return;
    
    // Validate thrust requires momentum
    if (move === 'thrust' && player.momentum <= 0) {
      socket.emit('error', 'Thrust requires momentum');
      return;
    }
    
    player.move = move;
    player.ready = true;
    socket.emit('moveConfirmed', move);
    
    // Notify opponent
    socket.to(roomCode).emit('opponentReady');
    
    // Check if both ready
    const playerIds = Object.keys(game.players);
    const allReady = playerIds.every(id => game.players[id].ready);
    
    if (allReady && playerIds.length === 2) {
      const result = resolveRound(roomCode);
      io.to(roomCode).emit('roundResult', result);
      
      if (result.gameOver) {
        // Keep room for rematch
      }
    }
  });
  
  socket.on('rematch', () => {
    const roomCode = socket.roomCode;
    if (!roomCode || !rooms.has(roomCode)) return;
    
    const game = rooms.get(roomCode);
    const player = game.players[socket.id];
    if (!player) return;
    
    player.rematchReady = true;
    socket.to(roomCode).emit('opponentWantsRematch');
    
    // Check if both want rematch
    const playerIds = Object.keys(game.players);
    const allRematch = playerIds.every(id => game.players[id].rematchReady);
    
    if (allRematch && playerIds.length === 2) {
      // Reset game
      playerIds.forEach(id => {
        game.players[id].hp = STARTING_HP;
        game.players[id].momentum = 0;
        game.players[id].move = null;
        game.players[id].ready = false;
        game.players[id].rematchReady = false;
      });
      game.turn = 1;
      
      const gameState = {
        turn: game.turn,
        players: {}
      };
      
      playerIds.forEach(id => {
        gameState.players[id] = {
          name: game.players[id].name,
          hp: game.players[id].hp,
          momentum: game.players[id].momentum
        };
      });
      
      io.to(roomCode).emit('gameStart', gameState);
    }
  });
  
  socket.on('disconnect', () => {
    const roomCode = socket.roomCode;
    if (roomCode && rooms.has(roomCode)) {
      socket.to(roomCode).emit('opponentLeft');
      rooms.delete(roomCode);
    }
    console.log('Disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Crossed Blades running on port ${PORT}`);
});
