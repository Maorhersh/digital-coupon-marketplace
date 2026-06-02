/** Customer storefront: grid of available coupons + purchase + value reveal. */
import { useEffect, useState } from 'react';
import { api, RequestError } from '../api/client';
import { PublicProduct, PurchaseResult } from '../types';

export function CustomerPanel() {
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Map of productId -> revealed purchase result (with the coupon name kept for display).
  // Persisted to localStorage so purchases survive tab switches and page reloads —
  // customers have no login, so there is no server-side order history to reload from.
  const [revealed, setRevealed] = useState<Record<string, PurchaseResult & { name: string }>>(() => {
    try {
      return JSON.parse(localStorage.getItem('myPurchases') ?? '{}');
    } catch {
      return {};
    }
  });
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const { products } = await api.listCustomerProducts();
      setProducts(products);
    } catch (e) {
      setError(e instanceof RequestError ? e.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // Save purchases whenever they change, so they persist across reloads/tab switches.
  useEffect(() => {
    localStorage.setItem('myPurchases', JSON.stringify(revealed));
  }, [revealed]);

  async function purchase(id: string) {
    setBusyId(id);
    setError('');
    try {
      const name = products.find((p) => p.id === id)?.name ?? 'Your coupon';
      const result = await api.purchaseAsCustomer(id);
      setRevealed((prev) => ({ ...prev, [id]: { ...result, name } }));
      // Drop the purchased item from the available grid.
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (e) {
      setError(e instanceof RequestError ? `${e.code}: ${e.message}` : 'Purchase failed.');
    } finally {
      setBusyId(null);
    }
  }

  const revealedList = Object.values(revealed);

  return (
    <section>
      <h2>Available Coupons</h2>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error">{error}</p>}

      {products.length === 0 && !loading && <p className="muted">No coupons available right now.</p>}

      <div className="grid">
        {products.map((p) => (
          <div className="card" key={p.id}>
            {p.image_url && <img src={p.image_url} alt={p.name} />}
            <h3>{p.name}</h3>
            <p className="muted">{p.description}</p>
            <p className="price">${p.price.toFixed(2)}</p>
            <button onClick={() => void purchase(p.id)} disabled={busyId === p.id}>
              {busyId === p.id ? 'Purchasing…' : 'Purchase'}
            </button>
          </div>
        ))}
      </div>

      {revealedList.length > 0 && (
        <>
          <h2>Your Purchases</h2>
          <div className="grid">
            {revealedList.map((r) => (
              <div className="card revealed" key={r.product_id}>
                <h3>{r.name}</h3>
                <p className="muted">Paid ${r.final_price.toFixed(2)}</p>
                {r.value_type === 'IMAGE' ? (
                  <img src={r.value} alt="your coupon" />
                ) : (
                  <code className="value">{r.value}</code>
                )}
                <p className="muted">Use this to redeem your purchase.</p>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
