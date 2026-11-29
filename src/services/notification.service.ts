import type { Order } from '../types/index.ts';

export class NotificationService {
  // BUG: Unbounded in-memory history cache leads to memory leak in high-throughput environments
  private sentNotifications: Array<{ id: string; timestamp: Date; payload: any }> = [];

  public async sendOrderConfirmation(order: Order): Promise<boolean> {
    // BUG: Missing email validation or null check
    if (!order.customer.email.includes('@')) {
      throw new Error(`Invalid recipient email: ${order.customer.email}`);
    }

    const payload = {
      to: order.customer.email,
      subject: `Order Confirmation #${order.id}`,
      body: `Thank you for your order! Total charged: $${order.pricing.total.toFixed(2)}`
    };

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 20));

    this.sentNotifications.push({
      id: order.id,
      timestamp: new Date(),
      payload
    });

    console.log(`[Notification] Confirmation sent to ${order.customer.email} for order ${order.id}`);
    return true;
  }

  public getNotificationCount(): number {
    return this.sentNotifications.length;
  }

  public getSentNotifications(): Array<{ id: string; timestamp: Date; payload: any }> {
    return this.sentNotifications;
  }
}
