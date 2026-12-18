/**
 * SyncClient: Lớp đồng bộ nhẹ sẵn sàng cho các lượt mở rộng về sau
 * (ví dụ chia sẻ lời nhắn hoặc khung hình giữa hai thiết bị).
 * Ở lượt đầu hoạt động hoàn toàn offline-first, không gửi request mạng lỗi.
 */
export class SyncClient {
  constructor(storage) {
    this.storage = storage;
    this.enabled = false;
    this.queue = [];
  }

  recordEvent(type, payload = {}) {
    this.queue.push({
      type,
      payload,
      at: Date.now()
    });
    if (this.queue.length > 50) {
      this.queue.shift();
    }
  }

  getQueuedCount() {
    return this.queue.length;
  }
}
