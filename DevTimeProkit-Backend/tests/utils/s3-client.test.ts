import { config } from '../../src/config';

// 모듈 모킹을 테스트 파일 상단으로 이동
const mockS3Client = jest.fn();
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: mockS3Client
}));

describe('S3 Client Unit Tests', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    process.env.NODE_ENV = 'test';
    mockS3Client.mockClear();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('개발 환경에서 올바른 설정으로 초기화되어야 함', () => {
    process.env.NODE_ENV = 'development';
    process.env.AWS_ACCESS_KEY_ID = 'test-key';
    process.env.AWS_SECRET_ACCESS_KEY = 'test-secret';

    // s3-client.ts 불러오기
    require('../../src/utils/s3-client');

    // development 환경에서는 credentials 및 tls=false 옵션을 기대
    expect(mockS3Client).toHaveBeenCalledWith({
      region: config.s3.region,
      credentials: {
        accessKeyId: 'test-key',
        secretAccessKey: 'test-secret'
      },
      forcePathStyle: true,
      endpoint: 'http://localhost:4566',
      tls: false
    });
  });

  it('프로덕션 환경에서 올바른 설정(환경 변수 사용)으로 초기화되어야 함', () => {
    process.env.NODE_ENV = 'production';
    process.env.AWS_ACCESS_KEY_ID = 'prod-key';
    process.env.AWS_SECRET_ACCESS_KEY = 'prod-secret';
    process.env.AWS_REGION = 'ap-northeast-2';

    require('../../src/utils/s3-client');

    // production 환경에서는 환경 변수의 credentials 사용
    expect(mockS3Client).toHaveBeenCalledWith({
      region: 'ap-northeast-2',
      credentials: {
        accessKeyId: 'prod-key',
        secretAccessKey: 'prod-secret'
      }
    });
  });
});