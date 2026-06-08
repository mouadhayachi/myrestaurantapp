import { Server } from 'socket.io';
import { Queue } from 'bullmq';
import { OnModuleInit } from '@nestjs/common';
export declare class QueueGateway implements OnModuleInit {
    private reservationsQueue;
    server: Server;
    constructor(reservationsQueue: Queue);
    onModuleInit(): void;
    emitUpdate(): Promise<void>;
}
