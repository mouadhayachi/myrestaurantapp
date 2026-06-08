import { Injectable } from '@nestjs/common';
import * as braintree from 'braintree';

@Injectable()
export class PaymentsService {
  private gateway: braintree.BraintreeGateway;

  constructor() {
    this.gateway = new braintree.BraintreeGateway({
      environment: braintree.Environment.Sandbox, // Change to Production later
      merchantId:'sts7xrfgmxz9gk6p',
      publicKey:'x3c4vh2wg6jw23bv',
      privateKey:'c125f3197657631e46bc379d65ac4886'
    });
  }

  // 1. Generate token for the frontend
  async getClientToken(): Promise<{ clientToken: string }> {
    const response = await this.gateway.clientToken.generate({});
    return { clientToken: response.clientToken };
  }

  // 2. Process the actual payment using the nonce
  async processPayment(nonce: string, amount: number) {
  const result = await this.gateway.transaction.sale({
    amount: amount.toFixed(2),
    paymentMethodNonce: nonce,
    options: {
      submitForSettlement: true,
    },
  });

  if (result.success) {
    return {
      success: true,
      transactionId: result.transaction.id,
      status: result.transaction.status,
    };
  }

  return {
    success: false,
    message: result.message,
  };
}
}