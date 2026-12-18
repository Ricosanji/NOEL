import http from 'node:http';
import { Server } from 'socket.io';

const PORT = Number(process.env.PORT || 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const SYNC_WINDOW_MS = 300;
const TIMEOUT_WINDOW_MS = 360;

/**
 * rooms: Map<code, {
 *   code: string,
 *   players: Set<string>,
 *   pendingSteps: Map<number, { taps: Map<string, number>, timer: NodeJS.Timeout | null, resolved: boolean }>
 * }>
 */
const rooms = new Map();

function generateRoomCode() {
  for (let i = 0; i < 100; i += 1) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function clearRoomTimers(room) {
  if (!room) return;
  for (const stepState of room.pendingSteps.values()) {
    if (stepState.timer) clearTimeout(stepState.timer);
  }
  room.pendingSteps.clear();
}

const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Máy chủ đồng bộ Bầu Trời Của Hai Ta đang hoạt động.');
});

const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN === '*' ? '*' : CORS_ORIGIN.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket) => {
  let currentRoomCode = null;

  const leaveCurrentRoom = () => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (room) {
      room.players.delete(socket.id);
      socket.leave(currentRoomCode);
      socket.to(currentRoomCode).emit('room:partner_left', { code: currentRoomCode });
      if (room.players.size === 0) {
        clearRoomTimers(room);
        rooms.delete(currentRoomCode);
      }
    }
    currentRoomCode = null;
  };

  socket.on('room:create', (ack) => {
    leaveCurrentRoom();
    const code = generateRoomCode();
    const room = {
      code,
      players: new Set([socket.id]),
      pendingSteps: new Map()
    };
    rooms.set(code, room);
    currentRoomCode = code;
    socket.join(code);

    if (typeof ack === 'function') {
      ack({ ok: true, code, role: 'host' });
    }
  });

  socket.on('room:join', ({ code } = {}, ack) => {
    const cleanCode = String(code || '').trim();
    const room = rooms.get(cleanCode);
    if (!room) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Không tìm thấy phòng với mã này.' });
      return;
    }
    if (room.players.size >= 2) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Phòng đã đủ 2 người.' });
      return;
    }

    leaveCurrentRoom();
    room.players.add(socket.id);
    currentRoomCode = cleanCode;
    socket.join(cleanCode);

    if (typeof ack === 'function') {
      ack({ ok: true, code: cleanCode, role: 'guest' });
    }
    io.to(cleanCode).emit('room:ready', { code: cleanCode, players: room.players.size });
  });

  socket.on('sync:start', ({ code, level } = {}) => {
    const room = rooms.get(String(code || currentRoomCode || ''));
    if (!room) return;
    clearRoomTimers(room);
    io.to(room.code).emit('sync:begin', {
      level: Number(level) || 1,
      startAt: Date.now() + 1400
    });
  });

  socket.on('sync:touch_state', ({ code, touching } = {}) => {
    const roomCode = String(code || currentRoomCode || '');
    if (!roomCode) return;
    socket.to(roomCode).emit('sync:partner_touch', { touching: Boolean(touching) });
  });

  socket.on('sync:tap', ({ code, step } = {}) => {
    const room = rooms.get(String(code || currentRoomCode || ''));
    if (!room || room.players.size < 2) return;

    const stepNum = Number(step);
    const now = Date.now();
    let stepState = room.pendingSteps.get(stepNum);

    if (!stepState) {
      stepState = { taps: new Map(), timer: null, resolved: false };
      room.pendingSteps.set(stepNum, stepState);
    }

    if (stepState.resolved || stepState.taps.has(socket.id)) return;
    stepState.taps.set(socket.id, now);

    if (stepState.taps.size >= 2) {
      if (stepState.timer) {
        clearTimeout(stepState.timer);
        stepState.timer = null;
      }
      stepState.resolved = true;
      const times = Array.from(stepState.taps.values());
      const deltaMs = Math.abs(times[0] - times[1]);

      if (deltaMs <= SYNC_WINDOW_MS) {
        io.to(room.code).emit('sync:matched', { step: stepNum, deltaMs });
      } else {
        io.to(room.code).emit('sync:missed', { step: stepNum, deltaMs, reason: 'too_far' });
      }
      room.pendingSteps.delete(stepNum);
      return;
    }

    // Chờ cú chạm của người còn lại trong ngưỡng timeout
    stepState.timer = setTimeout(() => {
      if (stepState.resolved) return;
      stepState.resolved = true;
      io.to(room.code).emit('sync:missed', { step: stepNum, reason: 'timeout' });
      room.pendingSteps.delete(stepNum);
    }, TIMEOUT_WINDOW_MS);
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom();
  });
});

httpServer.listen(PORT, () => {
  console.log(`Máy chủ đồng bộ Bầu Trời Của Hai Ta đang chạy ở cổng ${PORT}`);
});
