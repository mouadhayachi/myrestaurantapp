// src/queues/queue.gateway.ts
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, QueueEvents } from 'bullmq';
import { Injectable, OnModuleInit } from '@nestjs/common';

@WebSocketGateway({ cors: { origin: '*' } }) // Ensure CORS is enabled
@Injectable()
export class QueueGateway implements OnModuleInit {
    
  @WebSocketServer() server!: Server;
  constructor(@InjectQueue('reservations-queue') private reservationsQueue: Queue) {}
  onModuleInit() {
    // 1. Listen for internal BullMQ events
    const queueEvents = new QueueEvents('reservations-queue', { 
        connection: { host: '127.0.0.1', port: 6379 } 
    });

    // 2. Broadcast updates whenever the queue changes
    queueEvents.on('added', () => this.emitUpdate());
    queueEvents.on('completed', () => this.emitUpdate());
    queueEvents.on('failed', () => this.emitUpdate());
  }

  async emitUpdate() {
    // 3. Get the actual count from the injected queue
    const waiting = await this.reservationsQueue.getWaitingCount();
    
    // 4. Send to all connected frontend clients
    this.server.emit('queue-status', { 
        waiting, 
        timeEstimate: waiting * 2 // Your logic for estimated time
    });
  }
}