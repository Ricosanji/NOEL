import { io } from 'socket.io-client';

export function getInviteRoomFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    if (room && /^\d{4}$/.test(room.trim())) {
      return room.trim();
    }
  } catch {
    // Bỏ qua nếu URL không hợp lệ
  }
  return null;
}

/**
 * Socket.IO client kết nối lười (chỉ kết nối khi người chơi chọn phòng 2 người Online).
 */
export class RealtimeClient {
  constructor() {
    this.serverUrl =
      (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SOCKET_URL) ||
      'http://localhost:3001';
    this.socket = null;
    this.roomCode = null;
    this.role = null;
    this.listeners = new Map();
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    if (this.socket) {
      this.socket.on(event, callback);
    }
    return () => this.off(event, callback);
  }

  off(event, callback) {
    const set = this.listeners.get(event);
    if (set) set.delete(callback);
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  async connect() {
    if (this.socket && this.socket.connected) return true;

    this.disconnect();
    this.socket = io(this.serverUrl, {
      autoConnect: false,
      reconnectionAttempts: 2,
      timeout: 3500,
      transports: ['websocket', 'polling']
    });

    for (const [event, set] of this.listeners.entries()) {
      for (const fn of set) {
        this.socket.on(event, fn);
      }
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.disconnect();
        reject(new Error('Không thể kết nối tới máy chủ đồng bộ. Hãy thử chế độ Bạn đồng hành tự động.'));
      }, 3800);

      this.socket.once('connect', () => {
        clearTimeout(timer);
        resolve(true);
      });

      this.socket.once('connect_error', () => {
        clearTimeout(timer);
        this.disconnect();
        reject(new Error('Máy chủ hiện chưa bật hoặc không phản hồi. Bạn có thể chơi cùng Bạn đồng hành!'));
      });

      this.socket.connect();
    });
  }

  async createRoom() {
    await this.connect();
    return new Promise((resolve, reject) => {
      this.socket.emit('room:create', (res) => {
        if (res && res.ok) {
          this.roomCode = res.code;
          this.role = res.role;
          resolve(res);
        } else {
          reject(new Error(res?.error || 'Không tạo được phòng.'));
        }
      });
    });
  }

  async joinRoom(code) {
    await this.connect();
    return new Promise((resolve, reject) => {
      this.socket.emit('room:join', { code: String(code).trim() }, (res) => {
        if (res && res.ok) {
          this.roomCode = res.code;
          this.role = res.role;
          resolve(res);
        } else {
          reject(new Error(res?.error || 'Không vào được phòng.'));
        }
      });
    });
  }

  startMatch(level) {
    if (!this.socket || !this.roomCode) return;
    this.socket.emit('sync:start', { code: this.roomCode, level });
  }

  sendTap(step) {
    if (!this.socket || !this.roomCode) return;
    this.socket.emit('sync:tap', { code: this.roomCode, step });
  }

  sendTouchState(touching) {
    if (!this.socket || !this.roomCode) return;
    this.socket.emit('sync:touch_state', { code: this.roomCode, touching });
  }

  buildInviteUrl() {
    if (!this.roomCode) return window.location.href;
    const url = new URL(window.location.href);
    url.searchParams.set('room', this.roomCode);
    return url.toString();
  }

  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.roomCode = null;
    this.role = null;
  }
}
