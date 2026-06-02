/**
 * Purchase business logic — the critical, concurrency-sensitive path.
 *
 * Atomicity guarantee: the whole check-and-sell runs inside ONE database
 * transaction. The coupon row is locked with SELECT ... FOR UPDATE, so two
 * concurrent buyers of the same coupon are serialised: the first commits the
 * sale, the second re-reads is_sold = true and is rejected. This prevents
 * race conditions and double-spending.
 */
import { PoolClient } from 'pg';
import { withTransaction } from '../db/pool';
import { productRepository } from '../repositories/productRepository';
import { computeMinSellPrice } from './pricing';
import { Errors } from '../errors/AppError';
import { PurchaseResult } from '../types/domain';

/**
 * Core atomic routine. `proposedPrice` is the price the buyer is willing to
 * pay. Customers always pass exactly the minimum (computed by the caller);
 * resellers pass their own proposal, which must be >= the minimum.
 */
async function executePurchase(
  productId: string,
  resolveFinalPrice: (minPrice: number) => number,
): Promise<PurchaseResult> {
  return withTransaction(async (client: PoolClient) => {
    // Lock the row for the duration of the transaction.
    const coupon = await productRepository.findByIdForUpdate(client, productId);

    if (!coupon) throw Errors.productNotFound();
    if (coupon.is_sold) throw Errors.productAlreadySold();

    const minPrice = computeMinSellPrice(coupon.cost_price, coupon.margin_percentage);
    const finalPrice = resolveFinalPrice(minPrice);

    // Floor enforcement — never sell below the server-computed minimum.
    if (finalPrice < minPrice) throw Errors.resellerPriceTooLow();

    await productRepository.markSold(client, productId);

    // Reveal the secret value ONLY here, after a verified, committed sale.
    return {
      product_id: coupon.id,
      final_price: finalPrice,
      value_type: coupon.value_type,
      value: coupon.value,
    };
  });
}

export const purchaseService = {
  /**
   * Reseller purchase: validates the reseller's proposed price against the
   * minimum, then sells at the proposed price.
   */
  async purchaseAsReseller(productId: string, resellerPrice: unknown): Promise<PurchaseResult> {
    const price = typeof resellerPrice === 'number' ? resellerPrice : Number(resellerPrice);
    if (!Number.isFinite(price) || price <= 0) {
      throw Errors.validation('Field "reseller_price" must be a positive number.');
    }
    return executePurchase(productId, () => price);
  },

  /**
   * Direct customer purchase: always at exactly the computed minimum sell
   * price. The customer cannot influence pricing.
   */
  async purchaseAsCustomer(productId: string): Promise<PurchaseResult> {
    return executePurchase(productId, (minPrice) => minPrice);
  },
};
