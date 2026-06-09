"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisService = void 0;
const common_1 = require("@nestjs/common");
const ioredis_1 = __importDefault(require("ioredis"));
let RedisService = class RedisService {
    client;
    onModuleInit() {
        this.client = new ioredis_1.default({ host: 'localhost', port: 6379 });
        this.client.on('error', (err) => console.error('[Redis] Connection error:', err));
    }
    onModuleDestroy() {
        this.client.disconnect();
    }
    async recordCookingStart(orderId, itemId) {
        const key = `cooking_start:${orderId}:${itemId}`;
        await this.client.set(key, Date.now().toString(), 'EX', 86400);
    }
    async finalizeCookingTimer(orderId, itemId) {
        const key = `cooking_start:${orderId}:${itemId}`;
        const raw = await this.client.get(key);
        if (!raw)
            return null;
        await this.client.del(key);
        const startMs = parseInt(raw, 10);
        return Math.round((Date.now() - startMs) / 1000);
    }
    async clearOrderTimers(orderId) {
        const keys = await this.client.keys(`cooking_start:${orderId}:*`);
        if (keys.length > 0)
            await this.client.del(...keys);
    }
};
exports.RedisService = RedisService;
exports.RedisService = RedisService = __decorate([
    (0, common_1.Injectable)()
], RedisService);
//# sourceMappingURL=redis.service.js.map