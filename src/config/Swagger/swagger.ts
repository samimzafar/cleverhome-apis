import swaggerJSDoc from 'swagger-jsdoc';
import { APP_CONSTANTS } from '../../constants/AppConstant/app.constants';
import path from 'path';


export const swaggerOptions: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Clever Home API',
      version: '1.0.0',
      description: 'API documentation for Clever Home backend',
    },
    servers: [
      {
        url: APP_CONSTANTS.SWAGGER_URL || 'http://localhost:3000',
        description: 'Development Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },

  // ✅ Use absolute resolved paths
  apis: [
    path.resolve(__dirname, `../../modules/user/interfaces/http/routes/**/*.{ts,js}`),
    path.resolve(__dirname, `../../modules/system/interfaces/http/routes/**/*.{ts,js}`),
    path.resolve(__dirname, `../../modules/task/interfaces/http/routes/**/*.{ts,js}`),

    path.resolve(__dirname, `../../modules/user/interfaces/http/controllers/**/*.{ts,js}`),
    path.resolve(__dirname, `../../modules/system/interfaces/http/controllers/**/*.{ts,js}`),
    path.resolve(__dirname, `../../modules/task/interfaces/http/controllers/**/*.{ts,js}`),

  ],
};