// src/utils/presigned-url.ts
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { presignS3Client } from './s3-client';
import { config } from '../config';
import crypto from 'crypto';
import path from 'path';
import { ValidationError } from './custom-errors';

interface GeneratePresignedUrlParams {
  fileName: string;
  contentType: string;
}

export async function generatePresignedUrl({ fileName, contentType }: GeneratePresignedUrlParams) {
  if (!fileName || !contentType) {
    throw new ValidationError('파일명과 contentType은 필수입니다.', 400);
  }

  const fileExtension = path.extname(fileName);
  const baseFileName = path.basename(fileName, fileExtension).replace(/\s+/g, '-');
  const timestamp = Date.now();
  const randomString = crypto.randomBytes(8).toString('hex');
  const key = `uploads/${baseFileName}-${timestamp}-${randomString}${fileExtension}`;

  const command = new PutObjectCommand({
    Bucket: config.s3.bucket,
    Key: key,
    ContentType: contentType
  });

  const presignedUrl = await getSignedUrl(presignS3Client, command, {
    expiresIn: 300
  });

  return {
    presignedUrl,
    key
  };
}