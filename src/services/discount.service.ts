import type { DiscountCode, OrderItem, OrderPricing } from '../types/index.ts';

export class DiscountService {
  private promoCodes: Map<string, DiscountCode> = new Map();
  private readonly defaultTaxRate = 0.0825; // 8.25% sales tax
  private readonly flatShippingFee = 15.00;

  constructor(initialCodes?: DiscountCode[]) {
    if (initialCodes) {
      initialCodes.forEach(code => this.promoCodes.set(code.code.toUpperCase(), { ...code }));
    }
  }

  public registerDiscount(discount: DiscountCode): void {
    this.promoCodes.set(discount.code.toUpperCase(), { ...discount });
  }

  public getDiscount(code: string): DiscountCode | undefined {
    return this.promoCodes.get(code.toUpperCase());
  }

  /**
   * Validate if a discount code can be applied
   * BUG 1: Date check bug. `discount.expiresAt < new Date()` compares exact millisecond timestamps.
   * If a discount expires on "2026-11-29", it expires at 00:00:00 UTC instead of end of day.
   * BUG 2: Usage limit check never increments `timesUsed` anywhere in the service!
   */
  public isValidDiscount(code: string, currentSubtotal: number): { valid: boolean; reason?: string } {
    const discount = this.promoCodes.get(code.toUpperCase());
    if (!discount) {
      return { valid: false, reason: 'Invalid promo code' };
    }

    const now = new Date();
    if (discount.expiresAt < now) {
      return { valid: false, reason: 'Promo code has expired' };
    }

    if (discount.maxUsageLimit !== undefined && discount.timesUsed >= discount.maxUsageLimit) {
      return { valid: false, reason: 'Promo code usage limit reached' };
    }

    if (discount.minOrderAmount !== undefined && currentSubtotal < discount.minOrderAmount) {
      return {
        valid: false,
        reason: `Order subtotal must be at least $${discount.minOrderAmount} to use this code`
      };
    }

    return { valid: true };
  }

  /**
   * Calculate full pricing breakdown for items and applied discount codes
   * BUG 3: Floating point precision issue. Direct multiplication and subtraction
   * yields inaccurate decimal totals (e.g., $19.999999999999996).
   * BUG 4: Discount stacking bug: Discount amount is not capped at subtotal,
   * meaning stacking large discounts can produce negative total pricing!
   */
  public calculatePricing(items: OrderItem[], discountCodes: string[] = []): OrderPricing {
    // Calculate subtotal
    const subtotal = items.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);

    let totalDiscount = 0;

    for (const code of discountCodes) {
      const discount = this.promoCodes.get(code.toUpperCase());
      if (!discount) continue;

      if (discount.type === 'percentage') {
        // Floating point error: e.g. 100 * 0.15 + other calculations can produce .0000000000000002
        totalDiscount += subtotal * (discount.value / 100);
      } else if (discount.type === 'fixed') {
        totalDiscount += discount.value;
      } else if (discount.type === 'bogo') {
        // Buy One Get One free on eligible items
        for (const item of items) {
          if (discount.applicableProductIds?.includes(item.productId)) {
            const freeUnits = Math.floor(item.quantity / 2);
            totalDiscount += freeUnits * item.unitPrice;
          }
        }
      }

      // BUG: timesUsed is never incremented here:
      // discount.timesUsed += 1;
    }

    // Determine shipping (free shipping over $100 before discount)
    const shippingFee = subtotal > 100 ? 0 : this.flatShippingFee;

    // Calculate tax on discounted subtotal
    // BUG: Missing Math.max(0, subtotal - totalDiscount) allows negative tax & total
    const taxableAmount = subtotal - totalDiscount;
    const taxAmount = taxableAmount * this.defaultTaxRate;

    // Total calculation without round-to-cents
    const total = taxableAmount + taxAmount + shippingFee;

    return {
      subtotal,
      discountAmount: totalDiscount,
      taxAmount,
      shippingFee,
      total
    };
  }
}
