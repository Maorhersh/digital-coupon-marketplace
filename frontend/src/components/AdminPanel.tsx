/**
 * Admin console with a token "login gate": nothing admin-related is shown until
 * the entered bearer token is verified against the server (a successful
 * GET /admin/products proves the token is valid). Only then are the
 * create-coupon form and the coupons table revealed.
 *
 * The session (token + authed flag) is owned by App and passed in as props, so
 * it survives switching to the Customer tab and back without re-logging in.
 */
import { Dispatch, FormEvent, SetStateAction, useEffect, useState } from 'react';
import { api, RequestError } from '../api/client';
import { AdminProduct, CouponValueType } from '../types';

const EMPTY_FORM = {
  name: '',
  description: '',
  image_url: '',
  cost_price: '',
  margin_percentage: '',
  value_type: 'STRING' as CouponValueType,
  value: '',
};

interface AdminPanelProps {
  token: string;
  setToken: Dispatch<SetStateAction<string>>;
  authed: boolean;
  setAuthed: Dispatch<SetStateAction<boolean>>;
}

export function AdminPanel({ token, setToken, authed, setAuthed }: AdminPanelProps) {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof form>(key: K, val: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  /** Fetch the admin product list (also doubles as token verification). */
  async function loadProducts(): Promise<AdminProduct[]> {
    const { products } = await api.listAdminProducts(token);
    return products;
  }

  // Returning to the Admin tab while already signed in: re-fetch the latest list.
  useEffect(() => {
    if (authed) {
      void (async () => {
        try {
          setProducts(await loadProducts());
        } catch (err) {
          setError(err instanceof RequestError ? `${err.code}: ${err.message}` : 'Failed to load.');
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** "Login gate": verify the token by attempting an authenticated call. */
  async function signIn(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setError('Enter the admin token to sign in.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const list = await loadProducts();
      setProducts(list);
      setAuthed(true);
    } catch (err) {
      // 401 (or anything else) keeps the gate closed.
      setError(
        err instanceof RequestError
          ? err.code === 'UNAUTHORIZED'
            ? 'Invalid password.'
            : `${err.code}: ${err.message}`
          : 'Sign in failed.',
      );
    } finally {
      setLoading(false);
    }
  }

  function signOut() {
    setAuthed(false);
    setToken('');
    setProducts([]);
    setForm({ ...EMPTY_FORM });
    setError('');
    setNotice('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.createCoupon(token, {
        name: form.name,
        description: form.description,
        image_url: form.image_url,
        cost_price: Number(form.cost_price),
        margin_percentage: Number(form.margin_percentage),
        value_type: form.value_type,
        value: form.value,
      });
      setNotice(`Created "${form.name}".`);
      setForm({ ...EMPTY_FORM });
      setProducts(await loadProducts());
    } catch (err) {
      setError(err instanceof RequestError ? `${err.code}: ${err.message}` : 'Create failed.');
    }
  }

  async function remove(id: string) {
    setError('');
    try {
      await api.deleteCoupon(token, id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof RequestError ? `${err.code}: ${err.message}` : 'Delete failed.');
    }
  }

  // ---- Locked view: only the token gate is visible ----
  if (!authed) {
    return (
      <section className="admin-gate">
        <h2>Admin panel</h2>
        <form className="token-row" onSubmit={signIn}>
          <label>
            <input
              type="password"
              placeholder="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </label>
          <button type="submit" disabled={loading}>
            {loading ? 'Verifying…' : 'Sign In'}
          </button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>
    );
  }

  // ---- Unlocked view: full admin console ----
  return (
    <section>
      <div className="row-between admin-header">
        <h2>Admin Console</h2>
        <button className="link-danger" onClick={signOut}>
          Log out
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <h3>Create Coupon</h3>
      <form className="form" onSubmit={submit}>
        <label>
          Name
          <input value={form.name} onChange={(e) => update('name', e.target.value)} required />
        </label>
        <label>
          Description
          <input value={form.description} onChange={(e) => update('description', e.target.value)} />
        </label>
        <label>
          Image URL
          <input value={form.image_url} onChange={(e) => update('image_url', e.target.value)} />
        </label>
        <label>
          Cost Price
          <input
            type="number" step="0.01" min="0"
            value={form.cost_price}
            onChange={(e) => update('cost_price', e.target.value)}
            required
          />
        </label>
        <label>
          Margin %
          <input
            type="number" step="0.01" min="0"
            value={form.margin_percentage}
            onChange={(e) => update('margin_percentage', e.target.value)}
            required
          />
        </label>
        <label>
          Value Type
          <select
            value={form.value_type}
            onChange={(e) => update('value_type', e.target.value as CouponValueType)}
          >
            <option value="STRING">STRING</option>
            <option value="IMAGE">IMAGE</option>
          </select>
        </label>
        <label>
          Secret Value
          <input value={form.value} onChange={(e) => update('value', e.target.value)} required />
        </label>
        <button type="submit">Create</button>
      </form>

      <h3>All Coupons</h3>
      {products.length === 0 ? (
        <p className="muted">No coupons yet.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Cost</th>
              <th>Margin %</th>
              <th>Min Sell</th>
              <th>Type</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>${p.cost_price.toFixed(2)}</td>
                <td>{p.margin_percentage}</td>
                <td>${p.minimum_sell_price.toFixed(2)}</td>
                <td>{p.value_type}</td>
                <td>
                  <span className={p.is_sold ? 'badge sold' : 'badge available'}>
                    {p.is_sold ? 'SOLD' : 'AVAILABLE'}
                  </span>
                </td>
                <td>
                  <button
                    className="link-danger"
                    onClick={() => void remove(p.id)}
                    disabled={p.is_sold}
                    title={p.is_sold ? 'Sold coupons are kept as permanent records' : 'Delete this coupon'}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
