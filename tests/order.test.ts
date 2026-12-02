import { test, describe } from 'node:test';
import assert from 'node:assert';
import { InventoryService } from '../src/services/inventory.service.ts';
import { DiscountService } from '../src/services/discount.service.ts';
import { NotificationService } from '../src/services/notification.service.ts';
import { OrderService } from '../src/services/order.service.ts';
import type { Customer } from '../src/types/index.ts';

describe('Order & Checkout Engine Test Suite', () => {
  const dummyCustomer: Customer = {
    id: 'CUST-1',
    name: 'Jane Doe',
    email: 'jane@example.com',
    shippingAddress: {
      street: '100 Main St',
      city: 'Austin',
      state: 'TX',
      zipCode: '78701',
      country: 'USA'
    },
    billingAddress: {
      street: '100 Main St',
      city: 'Austin',
      state: 'TX',
      zipCode: '78701',
      country: 'USA'
    }
  };

  test('should create order and calculate accurate subtotal', async () => {
    const inv = new InventoryService([
      { productId: 'ITEM-1', productName: 'Item 1', stock: 5, reserved: 0, price: 50, type: 'physical' }
    ]);
    const discounts = new DiscountService();
    const notifications = new NotificationService();
    const service = new OrderService(inv, discounts, notifications);

    const order = await service.createOrder({
      customer: dummyCustomer,
      items: [{ productId: 'ITEM-1', productName: 'Item 1', unitPrice: 50, quantity: 2, productType: 'physical' }]
    });

    assert.strictEqual(order.pricing.subtotal, 100);
    assert.strictEqual(order.status, 'pending');
    assert.strictEqual(inv.getProduct('ITEM-1')?.reserved, 2);
  });

  test('should successfully complete payment and deduct reserved stock', async () => {
    const inv = new InventoryService([
      { productId: 'ITEM-1', productName: 'Item 1', stock: 10, reserved: 0, price: 20, type: 'physical' }
    ]);
    const discounts = new DiscountService();
    const notifications = new NotificationService();
    const service = new OrderService(inv, discounts, notifications);

    const order = await service.createOrder({
      customer: dummyCustomer,
      items: [{ productId: 'ITEM-1', productName: 'Item 1', unitPrice: 20, quantity: 3, productType: 'physical' }]
    });

    const success = await service.processPayment(order.id, 'valid_token');
    assert.strictEqual(success, true);

    const updatedInv = inv.getProduct('ITEM-1');
    assert.strictEqual(updatedInv?.stock, 7);
    assert.strictEqual(updatedInv?.reserved, 0);
    assert.strictEqual(service.getOrder(order.id)?.status, 'completed');
  });

  test('should apply percentage discount correctly', () => {
    const discounts = new DiscountService([
      {
        code: 'HALF',
        type: 'percentage',
        value: 50,
        expiresAt: new Date(Date.now() + 100000),
        timesUsed: 0
      }
    ]);

    const pricing = discounts.calculatePricing(
      [{ productId: 'P1', productName: 'Widget', unitPrice: 100, quantity: 1, productType: 'physical' }],
      ['HALF']
    );

    assert.strictEqual(pricing.discountAmount, 50);
    assert.strictEqual(pricing.subtotal, 100);
  });

  test('demonstrates discount stacking vulnerability resulting in zero/negative pricing', () => {
    const discounts = new DiscountService([
      {
        code: 'SAVE100',
        type: 'fixed',
        value: 100,
        expiresAt: new Date(Date.now() + 100000),
        timesUsed: 0
      },
      {
        code: 'EXTRA50',
        type: 'fixed',
        value: 50,
        expiresAt: new Date(Date.now() + 100000),
        timesUsed: 0
      }
    ]);

    // Subtotal $120, total discounts $150
    const pricing = discounts.calculatePricing(
      [{ productId: 'P1', productName: 'Gadget', unitPrice: 120, quantity: 1, productType: 'physical' }],
      ['SAVE100', 'EXTRA50']
    );

    // BUG: Total discount exceeds subtotal and taxable amount goes negative
    assert.strictEqual(pricing.discountAmount, 150);
    assert.ok(pricing.subtotal - pricing.discountAmount < 0, 'Taxable amount becomes negative without clamp');
  });

  test('demonstrates inventory TOCTOU race condition under concurrent reservations', async () => {
    // Only 1 item in stock
    const inv = new InventoryService([
      { productId: 'RARE-1', productName: 'Rare GPU', stock: 1, reserved: 0, price: 999, type: 'physical' }
    ]);
    const discounts = new DiscountService();
    const notifications = new NotificationService();
    const service = new OrderService(inv, discounts, notifications);

    // Two users simultaneously order the last available item
    const [order1Result, order2Result] = await Promise.allSettled([
      service.createOrder({
        customer: dummyCustomer,
        items: [{ productId: 'RARE-1', productName: 'Rare GPU', unitPrice: 999, quantity: 1, productType: 'physical' }]
      }),
      service.createOrder({
        customer: dummyCustomer,
        items: [{ productId: 'RARE-1', productName: 'Rare GPU', unitPrice: 999, quantity: 1, productType: 'physical' }]
      })
    ]);

    // Both succeed due to lack of mutex/atomic reservation (overselling bug)
    assert.strictEqual(order1Result.status, 'fulfilled');
    assert.strictEqual(order2Result.status, 'fulfilled');

    const item = inv.getProduct('RARE-1');
    // Reserved is now 2 even though stock was only 1!
    assert.strictEqual(item?.reserved, 2);
  });

  test('handles digital orders or customers without shipping address', async () => {
    const inv = new InventoryService([
      { productId: 'DIGI-1', productName: 'E-Book', stock: 100, reserved: 0, price: 15, type: 'digital' },
      { productId: 'PHYS-1', productName: 'Book Print', stock: 10, reserved: 0, price: 25, type: 'physical' }
    ]);
    const discounts = new DiscountService();
    const notifications = new NotificationService();
    const service = new OrderService(inv, discounts, notifications);

    const digitalCustomer: Customer = {
      id: 'CUST-DIGITAL',
      name: 'Bob Digital',
      email: 'bob@example.com',
      // shippingAddress is undefined for digital customer
      billingAddress: {
        street: '456 Web Way',
        city: 'Seattle',
        state: 'WA',
        zipCode: '98101',
        country: 'USA'
      }
    };

    // Ordering purely digital item succeeds
    const digitalOrder = await service.createOrder({
      customer: digitalCustomer,
      items: [{ productId: 'DIGI-1', productName: 'E-Book', unitPrice: 15, quantity: 1, productType: 'digital' }]
    });
    assert.strictEqual(digitalOrder.status, 'pending');

    // BUG VERIFICATION: Ordering physical item with missing customer.shippingAddress throws TypeError
    await assert.rejects(
      async () => {
        await service.createOrder({
          customer: digitalCustomer,
          items: [{ productId: 'PHYS-1', productName: 'Book Print', unitPrice: 25, quantity: 1, productType: 'physical' }]
        });
      },
      (err: any) => {
        return err instanceof TypeError;
      }
    );
  });
});
