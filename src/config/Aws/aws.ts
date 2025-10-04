import { S3Client } from '@aws-sdk/client-s3';
import { APP_CONSTANTS } from '../../constants/AppConstant/app.constants';

const credentials = APP_CONSTANTS.AWS_ACCESS_KEY_ID!
  ? {
      accessKeyId: APP_CONSTANTS.AWS_ACCESS_KEY_ID!,
      secretAccessKey: APP_CONSTANTS.AWS_SECRET_ACCESS_KEY!,
    }
  : undefined;


export const s3 = new S3Client({
  region: APP_CONSTANTS.AWS_REGION!,
  credentials
});
