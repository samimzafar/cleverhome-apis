import { Router } from 'express';
import { createUserHandler, updateEmailHandler } from '../controllers/user.controller';
// import { authMiddleware } from '../../../../../middleware/auth.middleware';

const router = Router();
router.post('/', createUserHandler);

export default router;
