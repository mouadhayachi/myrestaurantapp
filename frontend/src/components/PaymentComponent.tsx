'use client';

import { useEffect, useRef, useState } from 'react';
import dropin from 'braintree-web-drop-in';

interface PaymentProps {
  amount: number;
  onClose: () => void;
  // Add the missing prop here so TypeScript recognizes it
  onPaymentComplete?: (nonce?: string) => void; 
}

export default function PaymentComponent({
  amount,
  onClose,
  onPaymentComplete, // Destructure it here
}: PaymentProps) {
  const [instance, setInstance] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const dropinContainer = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<any>(null);

  useEffect(() => {
    let mounted = true;

    const initDropin = async () => {
      try {
        const response = await fetch(
          'http://localhost:4000/api/payments/client-token'
        );

        const data = await response.json();

        if (!mounted || !dropinContainer.current) return;

        dropinContainer.current.innerHTML = '';

dropin.create(
          {
            authorization: data.clientToken,
            container: dropinContainer.current,
          },
          (err, dropinInstance) => {
            // 1. Add the !dropinInstance check here
            if (err || !dropinInstance) { 
              console.error('Braintree Error:', err);
              setMessage('Failed to load payment form.');
              return;
            }

            if (!mounted) {
              // Now TypeScript knows dropinInstance is 100% defined
              dropinInstance.teardown().catch(() => {});
              return;
            }

            instanceRef.current = dropinInstance;
            setInstance(dropinInstance);
          }
        );
      } catch (error) {
        console.error(error);
        setMessage('Failed to load payment form.');
      }
    };

    initDropin();

    return () => {
      mounted = false;

      const instance = instanceRef.current;
      instanceRef.current = null;

      if (instance) {
        instance.teardown().catch(() => {});
      }
    };
  }, []);

  const handlePayment = async () => {
    if (!instanceRef.current) return;

    try {
      setIsProcessing(true);
      setMessage('');

      const { nonce } =
        await instanceRef.current.requestPaymentMethod();

      const response = await fetch(
        'http://localhost:4000/api/payments/checkout',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            nonce,
            amount,
          }),
        }
      );

      const result = await response.json();

      if (result.success) {
        setPaymentSuccess(true);
        setTransactionId(result.transactionId || '');
        
        // Trigger the callback passed from the parent component
        if (onPaymentComplete) {
          onPaymentComplete(nonce);
        }

        setTimeout(() => {
          onClose();
        }, 3000);
      } else {
        setMessage(result.message || 'Payment failed');
      }
    } catch (error: any) {
      console.error(error);
      setMessage(error?.message || 'Payment failed');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">

      {/* LOADER OVERLAY */}
      {isProcessing && (
        <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-white px-6 py-4 border-4 border-black font-bold uppercase">
            Processing Payment...
          </div>
        </div>
      )}

      <div className="bg-white p-8 w-full max-w-md border-4 border-black relative">
        {!paymentSuccess ? (
          <>
            <h2 className="text-2xl uppercase mb-4 text-black">
              Total: ${amount.toFixed(2)}
            </h2>

            <div ref={dropinContainer} />

            {message && (
              <div className="mt-4 p-3 border text-sm">
                {message}
              </div>
            )}

            <div className="flex gap-4 mt-6">
              {/* CANCEL BUTTON */}
              <button
                type="button"
                disabled={isProcessing}
                onClick={async () => {
                  try {
                    setIsProcessing(true);

                    if (instanceRef.current) {
                      const instance = instanceRef.current;
                      instanceRef.current = null;

                      await instance.teardown();
                    }

                    onClose();
                  } catch (err) {
                    console.warn('Cancel teardown warning:', err);
                    onClose();
                  } finally {
                    setIsProcessing(false);
                  }
                }}
                className="flex-1 py-3 border-2 border-black font-bold uppercase text-black disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handlePayment}
                disabled={!instance || isProcessing}
                className="flex-1 py-3 bg-black text-white font-black uppercase disabled:opacity-50"
              >
                {isProcessing ? 'Processing...' : 'Pay Now'}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-2xl font-black uppercase text-green-600 mb-4">
              Payment Successful
            </h2>

            <div className="border p-4 bg-green-50">
              <div>
                <strong>Amount Paid:</strong>
                <div>${amount.toFixed(2)}</div>
              </div>

              <div className="mt-4">
                <strong>Transaction ID:</strong>
                <div className="font-mono break-all">
                  {transactionId}
                </div>
              </div>

              <div className="mt-4 text-sm text-gray-600">
                Closing automatically...
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full mt-6 py-3 bg-black text-white font-black uppercase"
            >
              Close
            </button>
          </>
        )}
      </div>
    </div>
  );
}