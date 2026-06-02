/** Domain types shared across the backend layers. */

export type ProductType = 'COUPON';
export type CouponValueType = 'STRING' | 'IMAGE';

/** Full coupon row as stored (includes secret fields — never sent to clients). */
export interface CouponRecord {
  id: string;
  name: string;
  description: string;
  type: ProductType;
  image_url: string;
  created_at: Date;
  updated_at: Date;
  cost_price: number;
  margin_percentage: number;
  is_sold: boolean;
  value_type: CouponValueType;
  value: string;
}

/** Public projection — safe to expose to resellers/customers. */
export interface PublicProduct {
  id: string;
  name: string;
  description: string;
  image_url: string;
  price: number; // = minimum_sell_price
}

/** Admin projection — pricing inputs + status, but still masks the secret value. */
export interface AdminProduct {
  id: string;
  name: string;
  description: string;
  type: ProductType;
  image_url: string;
  cost_price: number;
  margin_percentage: number;
  minimum_sell_price: number;
  is_sold: boolean;
  value_type: CouponValueType;
  created_at: Date;
  updated_at: Date;
}

/** Returned only immediately after a successful, verified purchase. */
export interface PurchaseResult {
  product_id: string;
  final_price: number;
  value_type: CouponValueType;
  value: string;
}

/** Inputs for creating a coupon (admin). */
export interface CreateCouponInput {
  name: string;
  description: string;
  image_url: string;
  cost_price: number;
  margin_percentage: number;
  value_type: CouponValueType;
  value: string;
}

/** Inputs for updating a coupon (admin) — all optional. */
export interface UpdateCouponInput {
  name?: string;
  description?: string;
  image_url?: string;
  cost_price?: number;
  margin_percentage?: number;
  value_type?: CouponValueType;
  value?: string;
  is_sold?: boolean;
}
