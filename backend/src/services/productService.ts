/**
 * Product business logic: catalogue reads, admin CRUD, and — crucially —
 * the projection/masking that keeps secret fields out of client responses.
 *
 * Masking rules:
 *  - Public (reseller/customer): expose only id, name, description, image_url,
 *    and the derived `price`. Never cost_price, margin_percentage, or value.
 *  - Admin: expose pricing inputs + computed minimum_sell_price + status,
 *    but still never the secret `value` in list/detail reads.
 */
import { productRepository } from '../repositories/productRepository';
import { computeMinSellPrice } from './pricing';
import { Errors } from '../errors/AppError';
import {
  AdminProduct,
  CouponRecord,
  CreateCouponInput,
  CouponValueType,
  PublicProduct,
  UpdateCouponInput,
} from '../types/domain';

/* ---- projections ---- */

function toPublic(record: CouponRecord): PublicProduct {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    image_url: record.image_url,
    price: computeMinSellPrice(record.cost_price, record.margin_percentage),
  };
}

function toAdmin(record: CouponRecord): AdminProduct {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    type: record.type,
    image_url: record.image_url,
    cost_price: record.cost_price,
    margin_percentage: record.margin_percentage,
    minimum_sell_price: computeMinSellPrice(record.cost_price, record.margin_percentage),
    is_sold: record.is_sold,
    value_type: record.value_type,
    created_at: record.created_at,
    updated_at: record.updated_at,
  };
}

/* ---- validation helpers (admin input) ---- */

const VALUE_TYPES: CouponValueType[] = ['STRING', 'IMAGE'];

function asString(value: unknown, field: string, { allowEmpty = false } = {}): string {
  if (typeof value !== 'string' || (!allowEmpty && value.trim() === '')) {
    throw Errors.validation(`Field "${field}" must be a non-empty string.`);
  }
  return value;
}

function asNonNegativeNumber(value: unknown, field: string): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw Errors.validation(`Field "${field}" must be a number >= 0.`);
  }
  return n;
}

function asValueType(value: unknown): CouponValueType {
  if (!VALUE_TYPES.includes(value as CouponValueType)) {
    throw Errors.validation(`Field "value_type" must be one of: ${VALUE_TYPES.join(', ')}.`);
  }
  return value as CouponValueType;
}

/* ---- service API ---- */

export const productService = {
  /** Public catalogue: unsold products, masked. */
  async listAvailablePublic(): Promise<PublicProduct[]> {
    const records = await productRepository.findAllAvailable();
    return records.map(toPublic);
  },

  /** Public single product, masked. 404 if missing. */
  async getPublic(id: string): Promise<PublicProduct> {
    const record = await productRepository.findById(id);
    if (!record) throw Errors.productNotFound();
    return toPublic(record);
  },

  /** Admin: all products with pricing + status (value still masked). */
  async listAllAdmin(): Promise<AdminProduct[]> {
    const records = await productRepository.findAll();
    return records.map(toAdmin);
  },

  /** Admin: single product. 404 if missing. */
  async getAdmin(id: string): Promise<AdminProduct> {
    const record = await productRepository.findById(id);
    if (!record) throw Errors.productNotFound();
    return toAdmin(record);
  },

  /** Admin: create a coupon after validating + normalising the payload. */
  async createCoupon(body: unknown): Promise<AdminProduct> {
    const b = (body ?? {}) as Record<string, unknown>;
    const input: CreateCouponInput = {
      name: asString(b.name, 'name'),
      description: asString(b.description, 'description', { allowEmpty: true }),
      image_url: asString(b.image_url, 'image_url', { allowEmpty: true }),
      cost_price: asNonNegativeNumber(b.cost_price, 'cost_price'),
      margin_percentage: asNonNegativeNumber(b.margin_percentage, 'margin_percentage'),
      value_type: asValueType(b.value_type),
      value: asString(b.value, 'value'),
    };
    const created = await productRepository.create(input);
    return toAdmin(created);
  },

  /** Admin: update a coupon. Validates only the provided fields. 404 if missing. */
  async updateCoupon(id: string, body: unknown): Promise<AdminProduct> {
    const b = (body ?? {}) as Record<string, unknown>;
    const input: UpdateCouponInput = {};

    if (b.name !== undefined) input.name = asString(b.name, 'name');
    if (b.description !== undefined) input.description = asString(b.description, 'description', { allowEmpty: true });
    if (b.image_url !== undefined) input.image_url = asString(b.image_url, 'image_url', { allowEmpty: true });
    if (b.cost_price !== undefined) input.cost_price = asNonNegativeNumber(b.cost_price, 'cost_price');
    if (b.margin_percentage !== undefined) input.margin_percentage = asNonNegativeNumber(b.margin_percentage, 'margin_percentage');
    if (b.value_type !== undefined) input.value_type = asValueType(b.value_type);
    if (b.value !== undefined) input.value = asString(b.value, 'value');
    if (b.is_sold !== undefined) {
      if (typeof b.is_sold !== 'boolean') throw Errors.validation('Field "is_sold" must be a boolean.');
      input.is_sold = b.is_sold;
    }

    if (Object.keys(input).length === 0) {
      throw Errors.validation('No updatable fields provided.');
    }

    const updated = await productRepository.update(id, input);
    if (!updated) throw Errors.productNotFound();
    return toAdmin(updated);
  },

  /** Admin: delete a coupon. 404 if missing. */
  async deleteCoupon(id: string): Promise<void> {
    const removed = await productRepository.delete(id);
    if (!removed) throw Errors.productNotFound();
  },
};
