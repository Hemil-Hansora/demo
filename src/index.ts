export type * from './types/index.ts';
export * from './services/inventory.service.ts';
export * from './services/discount.service.ts';
export * from './services/notification.service.ts';
export * from './services/order.service.ts';

import { InventoryService } from './services/inventory.service.ts';
import { DiscountService } from './services/discount.service.ts';
import { NotificationService } from './services/notification.service.ts';
import { OrderService } from './services/order.service.ts';
import type { Customer } from './types/index.ts';

async function main() {
  console.log('=== Initializing Enterprise Order Engine Demo ===');

  const inventoryService = new InventoryService([
    { productId: 'PROD-1', productName: 'Mechanical Keyboard', stock: 10, reserved: 0, price: 120.00, type: 'physical' },
    { productId: 'PROD-2', productName: 'Wireless Mouse', stock: 25, reserved: 0, price: 49.99, type: 'physical' },
    { productId: 'PROD-3', productName: 'Cloud Storage Pro (Annual)', stock: 999, reserved: 0, price: 99.00, type: 'digital' }
  ]);

  const discountService = new DiscountService([
    {
      code: 'WELCOME10',
      type: 'percentage',
      value: 10,
      expiresAt: new Date(Date.now() + 86400000 * 7),
      timesUsed: 0
    },
    {
      code: 'SAVE50',
      type: 'fixed',
      value: 50,
      minOrderAmount: 150,
      expiresAt: new Date(Date.now() + 86400000 * 14),
      timesUsed: 0,
      maxUsageLimit: 5
    }
  ]);

  const notificationService = new NotificationService();
  const orderService = new OrderService(inventoryService, discountService, notificationService);

  const customer: Customer = {
    id: 'CUST-1001',
    name: 'Alice Developer',
    email: 'alice@example.com',
    shippingAddress: {
      street: '123 Tech Boulevard',
      city: 'San Francisco',
      state: 'CA',
      zipCode: '94107',
      country: 'USA'
    },
    billingAddress: {
      street: '123 Tech Boulevard',
      city: 'San Francisco',
      state: 'CA',
      zipCode: '94107',
      country: 'USA'
    }
  };

  console.log('\n--- Creating Standard Order with Discount ---');
  const order = await orderService.createOrder({
    customer,
    items: [
      { productId: 'PROD-1', productName: 'Mechanical Keyboard', unitPrice: 120.00, quantity: 1, productType: 'physical' },
      { productId: 'PROD-2', productName: 'Wireless Mouse', unitPrice: 49.99, quantity: 2, productType: 'physical' }
    ],
    discountCodes: ['SAVE50']
  });

  console.log(`Order Created: #${order.id}`);
  console.log('Pricing Breakdown:', JSON.stringify(order.pricing, null, 2));

  console.log('\n--- Processing Payment ---');
  const paymentResult = await orderService.processPayment(order.id, 'tok_visa_valid');
  console.log(`Payment Success: ${paymentResult}`);
  console.log(`Final Order Status: ${orderService.getOrder(order.id)?.status}`);

  console.log('\n=== Demo Run Completed Successfully ===');
}

main().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
