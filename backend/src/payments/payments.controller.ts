import { Controller, Post, Get, Body } from '@nestjs/common';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}


  @Get('client-token') // This makes the full path 'api/payments/client-token'
  async getClientToken() {
    return this.paymentsService.getClientToken();
  }

  @Post('checkout')
  async checkout(@Body() body: { nonce: string; amount: number }) {
    return this.paymentsService.processPayment(body.nonce, body.amount);
  }
}