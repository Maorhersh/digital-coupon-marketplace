/**
 * Typed application errors. Each carries an HTTP status and a stable
 * machine-readable `errorCode` so the central error handler can emit the
 * required `{ error_code, message }` payload consistently.
 */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

// Factory helpers for the domain's well-known error cases.
export const Errors = {
  unauthorized: (message = 'Missing or invalid authorization token.') =>
    new AppError(401, 'UNAUTHORIZED', message),

  productNotFound: (message = 'Product not found.') =>
    new AppError(404, 'PRODUCT_NOT_FOUND', message),

  productAlreadySold: (message = 'Product has already been sold.') =>
    new AppError(409, 'PRODUCT_ALREADY_SOLD', message),

  resellerPriceTooLow: (message = 'Proposed price is below the minimum sell price.') =>
    new AppError(400, 'RESELLER_PRICE_TOO_LOW', message),

  validation: (message: string) =>
    new AppError(400, 'VALIDATION_ERROR', message),
};
