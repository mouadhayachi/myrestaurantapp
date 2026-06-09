import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client!: Redis;

  onModuleInit() {
    this.client = new Redis({ host: 'localhost', port: 6379 });
    this.client.on('error', (err) => console.error('[Redis] Connection error:', err));
  }

  onModuleDestroy() {
    this.client.disconnect();
  }

  /** Record the timestamp when a kitchen item starts cooking (status → PREPARING) */
  async recordCookingStart(orderId: string, itemId: string): Promise<void> {
    const key = `cooking_start:${orderId}:${itemId}`;
    await this.client.set(key, Date.now().toString(), 'EX', 86400); // 24h TTL safety
  }

  /**
   * Finalize cooking timer (status → READY).
   * Returns elapsed seconds, or null if no start was recorded.
   */
  async finalizeCookingTimer(orderId: string, itemId: string): Promise<number | null> {
    const key = `cooking_start:${orderId}:${itemId}`;
    const raw = await this.client.get(key);
    if (!raw) return null;

    await this.client.del(key);
    const startMs = parseInt(raw, 10);
    return Math.round((Date.now() - startMs) / 1000);
  }

  /** Clean up any remaining timer keys for an order (e.g. on order close) */
  async clearOrderTimers(orderId: string): Promise<void> {
    const keys = await this.client.keys(`cooking_start:${orderId}:*`);
    if (keys.length > 0) await this.client.del(...keys);
  }
}
