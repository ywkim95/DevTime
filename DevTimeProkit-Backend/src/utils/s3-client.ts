import { S3Client } from '@aws-sdk/client-s3';
import { config } from '../config';

const isLocal = process.env.NODE_ENV === 'development';
const isTest = process.env.NODE_ENV === 'test';

function createLocalS3Client(endpoint: string, forPresign = false): S3Client {
  return new S3Client({
    region: config.s3.region || (isTest ? 'us-east-1' : 'ap-northeast-2'),
    endpoint,
    forcePathStyle: true,
    tls: false,
    credentials: {
      accessKeyId: config.s3.accessKeyId || 'test',
      secretAccessKey: config.s3.secretAccessKey || 'test'
    },
    // LocalStack은 Presigned URL의 CRC32 체크섬 헤더를 지원하지 않음
    ...(forPresign && {
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED'
    })
  });
}

function createProductionS3Client(): S3Client {
  return new S3Client({
    region: config.s3.region || 'ap-northeast-2',
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!
    }
  });
}

export const s3Client = isTest
  ? createLocalS3Client(config.s3.endpoint || 'http://localhost:4566')
  : isLocal
    ? createLocalS3Client(config.s3.endpoint || 'http://localhost:4566')
    : createProductionS3Client();

/** Presigned URL 서명용 — 브라우저/프론트가 접근 가능한 public endpoint 사용 */
export const presignS3Client = isTest || isLocal
  ? createLocalS3Client(
    config.s3.publicEndpoint || config.s3.endpoint || 'http://localhost:4566',
    true
  )
  : s3Client;
