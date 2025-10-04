import { Request, Response, NextFunction } from 'express';
import { APP_CONSTANTS } from '../constants/AppConstant/app.constants';

const verifyRevenueCat = (req: Request, res: Response, next: NextFunction): void => {
  const auth = req.headers['authorization'];
  if (!auth || auth !== APP_CONSTANTS.RC_WEBHOOK_SECRET) {
    res.sendStatus(401);
    return;
    }
    console.log("✅ RevenueCat webhook verified successfully");
  next();
  };

export default verifyRevenueCat;
