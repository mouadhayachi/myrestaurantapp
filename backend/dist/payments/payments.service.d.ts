import * as braintree from 'braintree';
export declare class PaymentsService {
    private gateway;
    constructor();
    getClientToken(): Promise<{
        clientToken: string;
    }>;
    processPayment(nonce: string, amount: number): Promise<{
        success: boolean;
        transactionId: string;
        status: braintree.TransactionStatus;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
        transactionId?: undefined;
        status?: undefined;
    }>;
}
