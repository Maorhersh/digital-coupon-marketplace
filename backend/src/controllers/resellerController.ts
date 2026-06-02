/** HTTP layer for the reseller API. No business logic lives here. */
import { Request, Response } from 'express';
import { productService } from '../services/productService';
import { purchaseService } from '../services/purchaseService';

export const resellerController = {
  async listProducts(_req: Request, res: Response): Promise<void> {
    const products = await productService.listAvailablePublic();
    res.json({ products });
  },

  async getProduct(req: Request, res: Response): Promise<void> {
    const product = await productService.getPublic(req.params.productId);
    res.json(product);
  },

  async purchase(req: Request, res: Response): Promise<void> {
    const result = await purchaseService.purchaseAsReseller(
      req.params.productId,
      (req.body ?? {}).reseller_price,
    );
    res.json(result);
  },
};
