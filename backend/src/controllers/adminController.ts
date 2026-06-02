/** HTTP layer for the admin CRUD API. */
import { Request, Response } from 'express';
import { productService } from '../services/productService';

export const adminController = {
  async list(_req: Request, res: Response): Promise<void> {
    const products = await productService.listAllAdmin();
    res.json({ products });
  },

  async get(req: Request, res: Response): Promise<void> {
    const product = await productService.getAdmin(req.params.productId);
    res.json(product);
  },

  async create(req: Request, res: Response): Promise<void> {
    const product = await productService.createCoupon(req.body);
    res.status(201).json(product);
  },

  async update(req: Request, res: Response): Promise<void> {
    const product = await productService.updateCoupon(req.params.productId, req.body);
    res.json(product);
  },

  async remove(req: Request, res: Response): Promise<void> {
    await productService.deleteCoupon(req.params.productId);
    res.status(204).send();
  },
};
