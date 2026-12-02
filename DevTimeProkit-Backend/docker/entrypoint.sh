#!/bin/sh
set -e

echo "⏳ PostgreSQL 연결 대기 중..."
until node -e "
const { Client } = require('pg');
const client = new Client({ connectionString: process.env.DATABASE_URL });
client.connect()
  .then(() => client.end())
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
" >/dev/null 2>&1; do
  sleep 2
done
echo "✅ PostgreSQL 준비 완료"

echo "⏳ Redis 연결 대기 중..."
until node -e "
const { createClient } = require('redis');
const client = createClient({ url: process.env.REDIS_URL });
client.connect()
  .then(() => client.quit())
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
" >/dev/null 2>&1; do
  sleep 2
done
echo "✅ Redis 준비 완료"

if [ -n "$AWS_S3_ENDPOINT" ]; then
  echo "⏳ LocalStack(S3) 연결 대기 중..."
  until curl -sf "${AWS_S3_ENDPOINT}/_localstack/health" >/dev/null 2>&1; do
    sleep 2
  done
  echo "✅ LocalStack 준비 완료"
fi

echo "🚀 DB 마이그레이션 및 시드 데이터 생성..."
node dist/scripts/init-local.js

echo "🌐 API 서버 시작..."
exec node dist/server.js
