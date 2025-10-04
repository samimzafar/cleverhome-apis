
import express from 'express';
import verifyRevenueCat from '../../../../../middleware/verifyRevenueCat';
import { handleRevenueCatWebhook } from '../controllers/revenueCat.controller';

const router = express.Router();


router.post('/revenuecat',verifyRevenueCat,handleRevenueCatWebhook)

export default router;