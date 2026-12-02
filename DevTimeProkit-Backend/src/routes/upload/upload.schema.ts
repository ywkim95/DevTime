import { Type } from '@sinclair/typebox';
import { FastifySchema } from 'fastify';

export const GetPresignedUrlSchema: FastifySchema = {
  tags: ['file'],
  description: 'Presigned URL 발급',
  summary: '프로필 이미지 업로드를 위한 S3 Presigned URL을 발급합니다. JPEG, PNG, GIF만 허용되며, 반환된 URL로 클라이언트에서 직접 파일을 업로드합니다.',
  security: [{ bearerAuth: [] }],
  body: Type.Object({
    fileName: Type.String({
      description: '업로드할 파일 이름 (예: image.jpg)',
      examples: ['profile.jpg']
    }),
    contentType: Type.String({
      description: '파일의 MIME 타입',
      examples: ['image/jpeg', 'image/png', 'image/gif']
    })
  }),
  response: {
    200: Type.Object({
      presignedUrl: Type.String({
        description: '파일 업로드용 Presigned URL'
      }),
      key: Type.String({
        description: 'S3 버킷 내 파일 키'
      })
    })
  }
};
