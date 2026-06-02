/** Admin CRUD routes — all protected by the admin bearer token. */
import { Router } from 'express';
import { requireAdminAuth } from '../middleware/auth';
import { adminController } from '../controllers/adminController';
import { asyncHandler } from '../controllers/asyncHandler';

const router = Router();

router.use(requireAdminAuth);

router.get('/products', asyncHandler(adminController.list));
router.post('/products', asyncHandler(adminController.create));
router.get('/products/:productId', asyncHandler(adminController.get));
router.put('/products/:productId', asyncHandler(adminController.update));
router.delete('/products/:productId', asyncHandler(adminController.remove));

export default router;
