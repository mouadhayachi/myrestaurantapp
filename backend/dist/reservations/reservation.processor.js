"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReservationProcessor = void 0;
const bullmq_1 = require("@nestjs/bullmq");
let ReservationProcessor = class ReservationProcessor extends bullmq_1.WorkerHost {
    async process(job) {
        console.log(`\n🛎️  [RESERVATIONS QUEUE] Processing Job: ${job.name}`);
        if (job.name === 'send-confirmation-sms') {
            await this.sendSms(job.data.customerPhone, `Hi ${job.data.customerName}, your table for ${job.data.partySize} is confirmed!`);
        }
        else if (job.name === 'send-reminder-sms') {
            await this.sendSms(job.data.customerPhone, `Reminder: We will see you in 2 hours, ${job.data.customerName}!`);
        }
        console.log(`✅ [RESERVATIONS QUEUE] Job ${job.id} complete!\n`);
    }
    async sendSms(phone, message) {
        console.log(`📱 Sending SMS to ${phone}...`);
        await new Promise((resolve) => setTimeout(resolve, 1500));
        console.log(`💬 Message sent: "${message}"`);
    }
};
exports.ReservationProcessor = ReservationProcessor;
exports.ReservationProcessor = ReservationProcessor = __decorate([
    (0, bullmq_1.Processor)('reservations-queue')
], ReservationProcessor);
//# sourceMappingURL=reservation.processor.js.map