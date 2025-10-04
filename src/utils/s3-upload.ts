import { PutObjectCommand , GetObjectCommand  } from '@aws-sdk/client-s3';
import { s3 } from '../config/Aws/aws';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { APP_CONSTANTS } from '../constants/AppConstant/app.constants';

export async function uploadToS3(file: Express.Multer.File): Promise<string> {
  const fileExt = path.extname(file.originalname);
  const key = `profile-images/${uuidv4()}${fileExt}`;

  const command = new PutObjectCommand({
    Bucket: APP_CONSTANTS.AWS_S3_BUCKET_NAME!,
    Key: key,
    Body: file.buffer,
    ContentType: file.mimetype,
    // ACL: 'public-read',
  });

  await s3.send(command);

  // return `https://${APP_CONSTANTS.AWS_S3_BUCKET_NAME}.s3.${APP_CONSTANTS.AWS_REGION}.amazonaws.com/${key}`;
  return key;
}


export async function generatePresignedUrlFromKey(key: string, expiresInSeconds = 3600): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: APP_CONSTANTS.AWS_S3_BUCKET_NAME!,
    Key: key,
  });

  return await getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
}
