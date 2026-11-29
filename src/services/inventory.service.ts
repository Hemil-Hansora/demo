import type { InventoryItem, OrderItem } from '../types/index.ts';

export class InventoryService {
  private inventory: Map<string, InventoryItem> = new Map();

  constructor(initialItems?: InventoryItem[]) {
    if (initialItems) {
      initialItems.forEach(item => this.inventory.set(item.productId, { ...item }));
    }
  }

  public registerProduct(item: InventoryItem): void {
    this.inventory.set(item.productId, { ...item });
  }

  public getProduct(productId: string): InventoryItem | undefined {
    return this.inventory.get(productId);
  }

  public getAllProducts(): InventoryItem[] {
    return Array.from(this.inventory.values());
  }

  /**
   * Check and reserve stock for ordered items
   * BUG: Race condition / non-atomic reservation.
   * If two requests reserve the same item simultaneously, the stock check passes
   * for both before either updates the reserved count.
   */
  public async reserveStock(items: OrderItem[]): Promise<boolean> {
    for (const item of items) {
      const inv = this.inventory.get(item.productId);
      if (!inv) {
        throw new Error(`Product ${item.productId} not found in inventory.`);
      }

      // Check available stock
      const available = inv.stock - inv.reserved;
      if (available < item.quantity) {
        return false;
      }

      // Simulating asynchronous I/O (e.g. database query latency)
      // This gap creates a classic TOCTOU (Time-of-check to time-of-use) race condition
      await new Promise(resolve => setTimeout(resolve, 15));

      inv.reserved += item.quantity;
      this.inventory.set(item.productId, inv);
    }
    return true;
  }

  public deductReservedStock(items: OrderItem[]): void {
    for (const item of items) {
      const inv = this.inventory.get(item.productId);
      if (!inv) continue;

      inv.stock -= item.quantity;
      inv.reserved -= item.quantity;
      this.inventory.set(item.productId, inv);
    }
  }

  public releaseReservedStock(items: OrderItem[]): void {
    for (const item of items) {
      const inv = this.inventory.get(item.productId);
      if (!inv) continue;

      inv.reserved = Math.max(0, inv.reserved - item.quantity);
      this.inventory.set(item.productId, inv);
    }
  }

  /**
   * Restock items when an order is cancelled
   * BUG: Array.prototype.forEach does not wait for async promises to resolve.
   * Any errors thrown inside are unhandled and callers will proceed before restocking is complete.
   */
  public async restockOrder(items: OrderItem[]): Promise<void> {
    items.forEach(async (item) => {
      await new Promise(resolve => setTimeout(resolve, 10));
      const inv = this.inventory.get(item.productId);
      if (inv) {
        inv.stock += item.quantity;
        this.inventory.set(item.productId, inv);
      }
    });
  }
}
