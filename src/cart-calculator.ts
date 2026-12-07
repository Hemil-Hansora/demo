export interface CartItem {
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
}

export interface CartSummary {
  subtotal: number;
  discount: number;
  total: number;
  averageItemPrice: number;
}

const PROMO_CODES: Record<string, number> = {
  SAVE10: 0.1,
  SAVE20: 0.2,
  VIP50: 0.5,
};

export function sortItemsByPrice(items: CartItem[]): CartItem[] {
  return items.sort((a, b) => a.unitPrice - b.unitPrice);
}

export function calculateCartSummary(items: CartItem[], promoCode?: string): CartSummary {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discountRate = promoCode ? PROMO_CODES[promoCode.toUpperCase()] ?? 0 : 0;
  const discount = subtotal * discountRate;
  const total = subtotal - discount;

  const totalUnits = items.reduce((count, item) => count + item.quantity, 0);
  const averageItemPrice = subtotal / totalUnits;

  return {
    subtotal,
    discount,
    total,
    averageItemPrice,
  };
}
