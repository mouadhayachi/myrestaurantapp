import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';

@Processor('reservations-queue')
export class ReservationProcessor extends WorkerHost {
  
  async process(job: Job<any, any, string>): Promise<any> {
    console.log(`\n🛎️  [RESERVATIONS QUEUE] Processing Job: ${job.name}`);

    if (job.name === 'send-confirmation-sms') {
      await this.sendSms(job.data.customerPhone, `Hi ${job.data.customerName}, your table for ${job.data.partySize} is confirmed!`);
    } 
    else if (job.name === 'send-reminder-sms') {
      await this.sendSms(job.data.customerPhone, `Reminder: We will see you in 2 hours, ${job.data.customerName}!`);
    }

    console.log(`✅ [RESERVATIONS QUEUE] Job ${job.id} complete!\n`);
  }

  // Simulated external API call (like Twilio)
  private async sendSms(phone: string, message: string) {
    console.log(`📱 Sending SMS to ${phone}...`);
    await new Promise((resolve) => setTimeout(resolve, 1500)); // Simulate network delay
    console.log(`💬 Message sent: "${message}"`);
  }
}