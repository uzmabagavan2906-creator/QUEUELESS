import { Order } from "../types";

declare global {
  interface Window {
    Razorpay: any;
  }
}

export async function createRazorpayOrder(amount: number, receipt: string) {
  const response = await fetch('/api/payments/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, receipt }),
  });
  return response.json();
}

export function loadRazorpayScript() {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function initializeRazorpayPayment(
  orderData: any,
  onSuccess: (paymentId: string) => void,
  onFailure: (error: any) => void
) {
  const isLoaded = await loadRazorpayScript();
  if (!isLoaded) {
    onFailure("Razorpay SDK failed to load. Please check your internet connection.");
    return;
  }

  const razorpayKey = process.env.VITE_RAZORPAY_KEY_ID;
  if (!razorpayKey) {
    onFailure("Razorpay Public Key is missing. Please configure VITE_RAZORPAY_KEY_ID in your settings.");
    return;
  }

  const options = {
    key: razorpayKey,
    amount: orderData.amount,
    currency: "INR",
    name: "QueueLess",
    description: "Order Payment",
    order_id: orderData.id,
    handler: function (response: any) {
      onSuccess(response.razorpay_payment_id);
    },
    prefill: {
      name: "",
      email: "",
      contact: "",
    },
    theme: {
      color: "#4f46e5",
    },
  };

  const rzp = new window.Razorpay(options);
  rzp.open();
}
