/** HTTP layer for the direct-customer (frontend) API. */
import { Request, Response } from 'express';
import { productService } from '../services/productService';
import { purchaseService } from '../services/purchaseService';

export const customerController = {
  async listProducts(_req: Request, res: Response): Promise<void> {
    const products = await productService.listAvailablePublic();
    res.json({ products });
  },

  async getProduct(req: Request, res: Response): Promise<void> {
    const product = await productService.getPublic(req.params.productId);
    res.json(product);
  },

  // Customer always buys at the server-computed minimum sell price.
  async purchase(req: Request, res: Response): Promise<void> {
    const result = await purchaseService.purchaseAsCustomer(req.params.productId);
    res.json(result);
  },
};
