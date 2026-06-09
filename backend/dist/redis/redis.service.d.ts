import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
export declare class RedisService implements OnModuleInit, OnModuleDestroy {
    private client;
    onModuleInit(): void;
    onModuleDestroy(): void;
    recordCookingStart(orderId: string, itemId: string): Promise<void>;
    finalizeCookingTimer(orderId: string, itemId: string): Promise<number | null>;
    clearOrderTimers(orderId: string): Promise<void>;
}
