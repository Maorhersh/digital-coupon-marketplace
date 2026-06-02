/** Customer (frontend) API routes — public, no auth. Pricing is fixed server-side. */
import { Router } from 'express';
import { customerController } from '../controllers/customerController';
import { asyncHandler } from '../controllers/asyncHandler';

const router = Router();

router.get('/products', asyncHandler(customerController.listProducts));
router.get('/products/:productId', asyncHandler(customerController.getProduct));
router.post('/products/:productId/purchase', asyncHandler(customerController.purchase));

export default router;
