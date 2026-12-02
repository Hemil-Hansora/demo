import { EventEmitter } from 'events';
import type { Customer, Order, OrderItem, OrderStatus } from '../types/index.ts';
import { InventoryService } from './inventory.service.ts';
import { DiscountService } from './discount.service.ts';
import { NotificationService } from './notification.service.ts';

export interface CreateOrderInput {
  customer: Customer;
  items: OrderItem[];
  discountCodes?: string[];
  notes?: string;
}

export class OrderService {
  private orders: Map<string, Order> = new Map();
  private eventEmitter: EventEmitter = new EventEmitter();
  private inventoryService: InventoryService;
  private discountService: DiscountService;
  private notificationService: NotificationService;

  constructor(
    inventoryService: InventoryService,
    discountService: DiscountService,
    notificationService: NotificationService
  ) {
    this.inventoryService = inventoryService;
    this.discountService = discountService;
    this.notificationService = notificationService;
  }

  public getOrder(orderId: string): Order | undefined {
    return this.orders.get(orderId);
  }

  public getAllOrders(): Order[] {
    return Array.from(this.orders.values());
  }

  /**
   * Create a new order with inventory reservation, pricing calculation, and events.
   *
   * BUG 1: EventEmitter memory leak:
   * Attaching a new listener to this.eventEmitter on every method call will exceed
   * default MaxListeners (10) and leak memory over time.
   *
   * BUG 2: Unsafe property access (Null Pointer):
   * Accesses order.customer.shippingAddress.zipCode directly without optional chaining.
   * Digital-only orders or customers without shippingAddress will crash with:
   * TypeError: Cannot read properties of undefined (reading 'zipCode').
   */
  public async createOrder(input: CreateOrderInput): Promise<Order> {
    if (!input.items || input.items.length === 0) {
      throw new Error('Order must contain at least one item');
    }

    // Validate discounts
    const validCodes: string[] = [];
    const tempSubtotal = input.items.reduce((s, i) => s + (i.unitPrice * i.quantity), 0);

    if (input.discountCodes) {
      for (const code of input.discountCodes) {
        const check = this.discountService.isValidDiscount(code, tempSubtotal);
        if (check.valid) {
          validCodes.push(code);
        } else {
          console.warn(`[OrderService] Promo code ${code} skipped: ${check.reason}`);
        }
      }
    }

    // Reserve inventory
    const reserved = await this.inventoryService.reserveStock(input.items);
    if (!reserved) {
      throw new Error('Insufficient inventory to fulfill order items');
    }

    // Calculate pricing
    const pricing = this.discountService.calculatePricing(input.items, validCodes);

    const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newOrder: Order = {
      id: orderId,
      customer: input.customer,
      items: input.items,
      status: 'pending',
      appliedDiscountCodes: validCodes,
      pricing,
      createdAt: new Date(),
      updatedAt: new Date(),
      notes: input.notes
    };

    // BUG 1: Memory leak - listener registered on every single order creation
    this.eventEmitter.on('order_created', (ord: Order) => {
      console.log(`[OrderService:Event] Order event triggered for #${ord.id}`);
    });

    // BUG 2: Null pointer exception when customer has no shippingAddress (e.g. digital goods)
    const hasPhysicalItems = input.items.some(item => item.productType === 'physical');
    if (hasPhysicalItems) {
      // Unsafe access: shippingAddress can be undefined
      const destinationZip = input.customer.shippingAddress.zipCode;
      console.log(`[OrderService] Physical shipment routed to ZIP: ${destinationZip}`);
    }

    this.orders.set(orderId, newOrder);
    this.eventEmitter.emit('order_created', newOrder);

    return newOrder;
  }

  /**
   * Process payment for an existing order
   * BUG 3: Silent error swallowing and improper transaction state rollback.
   * When payment fails, the caught error is logged but not re-thrown, leaving the order
   * in 'pending' status without reverting reserved inventory.
   */
  public async processPayment(orderId: string, paymentToken: string): Promise<boolean> {
    const order = this.orders.get(orderId);
    if (!order) {
      throw new Error(`Order ${orderId} does not exist`);
    }

    if (order.status !== 'pending') {
      throw new Error(`Cannot pay for order in ${order.status} status`);
    }

    try {
      // Simulate external payment gateway call
      if (paymentToken === 'fail_token') {
        throw new Error('Payment gateway rejected transaction: Insufficient funds');
      }

      // Success flow
      this.inventoryService.deductReservedStock(order.items);
      order.status = 'completed';
      order.updatedAt = new Date();
      this.orders.set(orderId, order);

      // Asynchronously send confirmation
      await this.notificationService.sendOrderConfirmation(order);
      return true;
    } catch (err: any) {
      // BUG 3: Silent swallowing. Does not release reserved stock or mark order as failed!
      console.error(`[OrderService] Payment failed for order ${orderId}:`, err.message);
      return false;
    }
  }

  /**
   * Cancel an order and release or restock items
   * BUG 4: Missing state machine validation.
   * Cancelling an already refunded or cancelled order still attempts restock and double-credits stock.
   */
  public async cancelOrder(orderId: string): Promise<void> {
    const order = this.orders.get(orderId);
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    // BUG: Missing check: if (order.status === 'cancelled') return;
    if (order.status === 'pending') {
      this.inventoryService.releaseReservedStock(order.items);
    } else {
      // Orders that were completed get restocked
      await this.inventoryService.restockOrder(order.items);
    }

    order.status = 'cancelled';
    order.updatedAt = new Date();
    this.orders.set(orderId, order);
    console.log(`[OrderService] Order ${orderId} has been cancelled.`);
  }
}
