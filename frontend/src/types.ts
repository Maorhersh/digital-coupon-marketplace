export type CouponValueType = 'STRING' | 'IMAGE';

/** Masked product as returned by the public catalogue endpoints. */
export interface PublicProduct {
  id: string;
  name: string;
  description: string;
  image_url: string;
  price: number;
}

/** Admin view of a product (pricing + status; secret value still masked). */
export interface AdminProduct {
  id: string;
  name: string;
  description: string;
  type: string;
  image_url: string;
  cost_price: number;
  margin_percentage: number;
  minimum_sell_price: number;
  is_sold: boolean;
  value_type: CouponValueType;
  created_at: string;
  updated_at: string;
}

/** Payload returned immediately after a successful purchase. */
export interface PurchaseResult {
  product_id: string;
  final_price: number;
  value_type: CouponValueType;
  value: string;
}

export interface ApiError {
  error_code: string;
  message: string;
}
