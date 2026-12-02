export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['./tests/setup.ts'],
  testMatch: ['**/*.test.ts'],
  testTimeout: 10000,
  detectOpenHandles: true,
  maxWorkers: 1,
  forceExit: true,

  // 테스트 환경 변수 설정
  setupFiles: ['<rootDir>/tests/config/setup-env.ts'],

  // 커버리지 설정 추가
  collectCoverage: true,
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/types/**',
    '!src/config/**',
    '!src/db/schema/**',
    '!src/constants/**',
    '!src/**/index.ts'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'clover'],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  }
};
