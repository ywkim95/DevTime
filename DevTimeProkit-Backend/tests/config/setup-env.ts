// Jest 테스트 환경 변수 설정
// setupFilesAfterEnv 이전에 실행됨

process.env.NODE_ENV = 'test';
process.env.AWS_S3_BUCKET = 'test-bucket';
process.env.AWS_REGION = 'ap-northeast-2';
process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
process.env.JWT_SECRET = 'test-jwt-secret';

