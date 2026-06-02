/** Reseller API routes — all protected by the reseller bearer token. */
import { Router } from 'express';
import { requireResellerAuth } from '../middleware/auth';
import { resellerController } from '../controllers/resellerController';
import { asyncHandler } from '../controllers/asyncHandler';

const router = Router();

router.use(requireResellerAuth);

router.get('/products', asyncHandler(resellerController.listProducts));
router.get('/products/:productId', asyncHandler(resellerController.getProduct));
router.post('/products/:productId/purchase', asyncHandler(resellerController.purchase));

export default router;
