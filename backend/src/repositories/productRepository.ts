/**
 * Data access layer for products/coupons. Pure SQL only — no business logic.
 *
 * Numeric columns come back from `pg` as strings (to preserve precision), so
 * every read coerces them to numbers via the row mappers below.
 */
import { PoolClient } from 'pg';
import { pool } from '../db/pool';
import {
  CouponRecord,
  CreateCouponInput,
  UpdateCouponInput,
} from '../types/domain';

// Columns that make up a full coupon (product JOIN coupon).
const FULL_COLUMNS = `
  p.id, p.name, p.description, p.type, p.image_url, p.created_at, p.updated_at,
  c.cost_price, c.margin_percentage, c.is_sold, c.value_type, c.value
`;

/* Coerce a joined row into a typed CouponRecord (numerics -> number). */
function mapRow(row: any): CouponRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    type: row.type,
    image_url: row.image_url,
    created_at: row.created_at,
    updated_at: row.updated_at,
    cost_price: Number(row.cost_price),
    margin_percentage: Number(row.margin_percentage),
    is_sold: row.is_sold,
    value_type: row.value_type,
    value: row.value,
  };
}

export const productRepository = {
  /** All coupons, newest first (admin view). */
  async findAll(): Promise<CouponRecord[]> {
    const { rows } = await pool.query(
      `SELECT ${FULL_COLUMNS}
         FROM products p
         JOIN coupons c ON c.product_id = p.id
        ORDER BY p.created_at DESC`,
    );
    return rows.map(mapRow);
  },

  /** Only unsold coupons (public catalog), newest first. */
  async findAllAvailable(): Promise<CouponRecord[]> {
    const { rows } = await pool.query(
      `SELECT ${FULL_COLUMNS}
         FROM products p
         JOIN coupons c ON c.product_id = p.id
        WHERE c.is_sold = false
        ORDER BY p.created_at DESC`,
    );
    return rows.map(mapRow);
  },

  /** Single coupon by id, or null if missing. */
  async findById(id: string): Promise<CouponRecord | null> {
    const { rows } = await pool.query(
      `SELECT ${FULL_COLUMNS}
         FROM products p
         JOIN coupons c ON c.product_id = p.id
        WHERE p.id = $1`,
      [id],
    );
    return rows.length ? mapRow(rows[0]) : null;
  },

  /**
   * Lock and read a single coupon row FOR UPDATE within an existing
   * transaction. Used by the atomic purchase flow to serialise concurrent
   * buyers of the same coupon and prevent double-spend.
   */
  async findByIdForUpdate(client: PoolClient, id: string): Promise<CouponRecord | null> {
    const { rows } = await client.query(
      `SELECT ${FULL_COLUMNS}
         FROM products p
         JOIN coupons c ON c.product_id = p.id
        WHERE p.id = $1
        FOR UPDATE OF c`,
      [id],
    );
    return rows.length ? mapRow(rows[0]) : null;
  },

  /** Mark a coupon sold within an existing transaction. */
  async markSold(client: PoolClient, id: string): Promise<void> {
    await client.query(
      `UPDATE coupons SET is_sold = true WHERE product_id = $1`,
      [id],
    );
  },

  /** Insert a new product + coupon (admin). Returns the created record. */
  async create(input: CreateCouponInput): Promise<CouponRecord> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const productResult = await client.query(
        `INSERT INTO products (name, description, type, image_url)
         VALUES ($1, $2, 'COUPON', $3)
         RETURNING id`,
        [input.name, input.description, input.image_url],
      );
      const productId = productResult.rows[0].id as string;
      await client.query(
        `INSERT INTO coupons
           (product_id, cost_price, margin_percentage, value_type, value)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          productId,
          input.cost_price,
          input.margin_percentage,
          input.value_type,
          input.value,
        ],
      );
      await client.query('COMMIT');
      const created = await this.findById(productId);
      // findById can't be null here — we just inserted it.
      return created as CouponRecord;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  /**
   * Patch an existing coupon (admin). Builds a dynamic SET clause from the
   * supplied fields. Returns the updated record, or null if not found.
   */
  async update(id: string, input: UpdateCouponInput): Promise<CouponRecord | null> {
    const productFields: Record<string, unknown> = {};
    const couponFields: Record<string, unknown> = {};

    if (input.name !== undefined) productFields.name = input.name;
    if (input.description !== undefined) productFields.description = input.description;
    if (input.image_url !== undefined) productFields.image_url = input.image_url;
    if (input.cost_price !== undefined) couponFields.cost_price = input.cost_price;
    if (input.margin_percentage !== undefined) couponFields.margin_percentage = input.margin_percentage;
    if (input.value_type !== undefined) couponFields.value_type = input.value_type;
    if (input.value !== undefined) couponFields.value = input.value;
    if (input.is_sold !== undefined) couponFields.is_sold = input.is_sold;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const exists = await client.query('SELECT 1 FROM products WHERE id = $1', [id]);
      if (exists.rowCount === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      if (Object.keys(productFields).length > 0) {
        const cols = Object.keys(productFields);
        const setClause = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
        await client.query(
          `UPDATE products SET ${setClause} WHERE id = $1`,
          [id, ...cols.map((c) => productFields[c])],
        );
      }

      if (Object.keys(couponFields).length > 0) {
        const cols = Object.keys(couponFields);
        const setClause = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
        await client.query(
          `UPDATE coupons SET ${setClause} WHERE product_id = $1`,
          [id, ...cols.map((c) => couponFields[c])],
        );
      }

      await client.query('COMMIT');
      return await this.findById(id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  /** Delete a product (cascades to its coupon). Returns true if removed. */
  async delete(id: string): Promise<boolean> {
    const result = await pool.query('DELETE FROM products WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  },
};
