/**
 * Thin fetch wrapper around the marketplace API. Base URL comes from the
 * build-time env var and defaults to same-origin `/api` (nginx proxies it to
 * the backend in the Docker setup, so there is no CORS to deal with).
 */
import {
  AdminProduct,
  ApiError,
  PublicProduct,
  PurchaseResult,
} from '../types';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

class RequestError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data as ApiError;
    throw new RequestError(
      err.error_code ?? 'UNKNOWN',
      err.message ?? `Request failed with status ${res.status}`,
    );
  }
  return data as T;
}

export const api = {
  // ---- Customer (public) ----
  listCustomerProducts: () =>
    request<{ products: PublicProduct[] }>('/v1/customer/products'),

  purchaseAsCustomer: (productId: string) =>
    request<PurchaseResult>(`/v1/customer/products/${productId}/purchase`, {
      method: 'POST',
    }),

  // ---- Admin (bearer token) ----
  listAdminProducts: (token: string) =>
    request<{ products: AdminProduct[] }>('/v1/admin/products', {}, token),

  createCoupon: (token: string, body: Record<string, unknown>) =>
    request<AdminProduct>(
      '/v1/admin/products',
      { method: 'POST', body: JSON.stringify(body) },
      token,
    ),

  deleteCoupon: (token: string, productId: string) =>
    request<void>(
      `/v1/admin/products/${productId}`,
      { method: 'DELETE' },
      token,
    ),
};

export { RequestError };
