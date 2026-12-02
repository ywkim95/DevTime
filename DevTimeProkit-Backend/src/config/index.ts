import dotenv from 'dotenv';

if (process.env.NODE_ENV === 'test') {
  dotenv.config({ path: '.env.test' });
} else {
  dotenv.config();
}

export const config = {
  port: process.env.PORT || 3000,
  db: {
    url: process.env.DATABASE_URL
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    accessTokenExpiresIn: '1h',
    refreshTokenExpiresIn: '240h'
  },
  rateLimit: {
    max: Number(process.env.RATE_LIMIT_MAX) || 1800, // 15분 동안 최대 요청 수
    timeWindow: Number(process.env.RATE_LIMIT_TIME_WINDOW) || 15 * 60 * 1000 // 15분 (milliseconds)
  },
  s3: {
    region: process.env.AWS_REGION,
    bucket: process.env.AWS_S3_BUCKET,
    endpoint: process.env.AWS_S3_ENDPOINT,
    // Presigned URL 등 클라이언트(브라우저)가 접근할 S3 주소. 미설정 시 endpoint와 동일
    publicEndpoint: process.env.AWS_S3_PUBLIC_ENDPOINT || process.env.AWS_S3_ENDPOINT,
    // 개발환경에서만 키를 추가
    ...(process.env.NODE_ENV === 'development' && {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    })
  }
} as const;

export type S3Config = typeof config.s3;
