import { PaymentsService } from './payments.service';
export declare class PaymentsController {
    private readonly paymentsService;
    constructor(paymentsService: PaymentsService);
    getClientToken(): Promise<{
        clientToken: string;
    }>;
    checkout(body: {
        nonce: string;
        amount: number;
    }): Promise<{
        success: boolean;
        transactionId: string;
        status: import("braintree").TransactionStatus;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
        transactionId?: undefined;
        status?: undefined;
    }>;
}
