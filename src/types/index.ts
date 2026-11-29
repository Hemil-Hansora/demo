export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled' | 'refunded';

export type ProductType = 'physical' | 'digital';

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  shippingAddress?: Address;
  billingAddress: Address;
}

export interface OrderItem {
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  productType: ProductType;
}

export type DiscountType = 'percentage' | 'fixed' | 'bogo';

export interface DiscountCode {
  code: string;
  type: DiscountType;
  value: number; // percentage (e.g., 20 for 20%) or fixed amount in dollars
  minOrderAmount?: number;
  expiresAt: Date;
  applicableProductIds?: string[];
  maxUsageLimit?: number;
  timesUsed: number;
}

export interface OrderPricing {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  total: number;
}

export interface Order {
  id: string;
  customer: Customer;
  items: OrderItem[];
  status: OrderStatus;
  appliedDiscountCodes: string[];
  pricing: OrderPricing;
  createdAt: Date;
  updatedAt: Date;
  notes?: string;
}

export interface InventoryItem {
  productId: string;
  productName: string;
  stock: number;
  reserved: number;
  price: number;
  type: ProductType;
}
