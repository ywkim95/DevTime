import { FastifyInstance } from 'fastify';
import { generatePresignedUrl } from '../../utils/presigned-url';
import { GetPresignedUrlSchema } from './upload.schema';
import { ValidationError } from '../../utils/custom-errors';
import { UPLOAD_MESSAGES } from '../../constants/error-messages';

interface UploadBody {
  fileName: string;
  contentType: string;
}

export async function uploadRoutes(server: FastifyInstance) {
  server.post<{
    Body: UploadBody;
  }>('/api/file/presigned-url', {
    schema: GetPresignedUrlSchema,
    onRequest: async (request) => {
      await request.jwtVerify();
    },
    handler: async (request, reply) => {
      const { fileName, contentType } = request.body;
      const clientIp = request.ip;

      const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/gif'];
      if (!allowedMimeTypes.includes(contentType)) {
        throw new ValidationError(UPLOAD_MESSAGES.ERROR.INVALID_MIME_TYPE);
      }

      const result = await generatePresignedUrl({
        fileName,
        contentType
      });

      server.log.info({
        event: 'presigned_url_generated',
        clientIp,
        fileName,
        contentType,
        key: result.key
      });

      return result;
    }
  });
} 