import { Response } from 'express';
import { APP_CONSTANTS } from '../constants/AppConstant/app.constants';

export function handleError(res: Response, error: unknown, status = 500): void {
  
  const message = error instanceof Error ? error.message : 'Internal Server Error';
  const isDevelopment = APP_CONSTANTS.NODE_ENV === 'development';
  
  res.status(status).json({ 
    success: false,
    error: message,
    timestamp: new Date().toISOString(),
    ...(isDevelopment && error instanceof Error && { stack: error.stack })
  });
}

export function handleSuccess(res: Response, data: any, message?: string, status = 200): void {
  res.status(status).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  });
}