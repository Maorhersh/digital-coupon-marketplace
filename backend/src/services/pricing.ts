/**
 * Pricing logic — the single source of truth for the marketplace.
 *
 * CRITICAL business rule: external clients must never set pricing. The
 * minimum sell price is always derived server-side from the coupon's
 * cost_price and margin_percentage using this exact formula:
 *
 *     minimum_sell_price = cost_price * (1 + margin_percentage / 100)
 */

/** Round to 2 decimal places, avoiding binary float drift. */
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeMinSellPrice(costPrice: number, marginPercentage: number): number {
  return round2(costPrice * (1 + marginPercentage / 100));
}
