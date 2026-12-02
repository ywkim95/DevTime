#!/bin/bash
set -e

# LocalStack이 완전히 시작될 때까지 대기
echo "Waiting for LocalStack to be ready..."
while ! awslocal s3 ls 2>/dev/null; do
  sleep 1
done

echo "Creating S3 bucket..."
awslocal s3 mb s3://dev-time-bucket || true
echo "Setting bucket ACL..."
awslocal s3api put-bucket-acl --bucket dev-time-bucket --acl public-read
echo "S3 bucket setup completed." 