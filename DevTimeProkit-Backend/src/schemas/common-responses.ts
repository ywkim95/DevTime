import { Type } from '@sinclair/typebox';

/**
 * 기본 성공 응답 스키마
 * @example { success: true, message: "작업이 완료되었습니다." }
 */
export const SuccessResponse = Type.Object({
    success: Type.Boolean({ description: '성공 여부' }),
    message: Type.String({ description: '응답 메시지' })
});

/**
 * 기본 에러 응답 스키마
 * @example { error: { message: "요청을 처리할 수 없습니다." } }
 */
export const ErrorResponse = Type.Object({
    error: Type.Object({
        message: Type.String({ description: '에러 메시지' })
    })
});

/**
 * 공통으로 사용되는 HTTP 응답 스키마 모음
 * Fastify 라우트 스키마의 response 객체에 spread하여 사용
 * @example response: { ...CommonResponses, 201: CustomSchema }
 */
export const CommonResponses = {
    200: SuccessResponse,
    400: ErrorResponse,
    401: Type.Object({
        error: Type.Object({
            message: Type.String({ description: '인증 실패 메시지' })
        })
    }),
    404: ErrorResponse,
    409: Type.Object({
        error: Type.Object({
            message: Type.String({ description: '충돌 에러 메시지' })
        })
    }),
    500: Type.Object({
        error: Type.Object({
            message: Type.String({ description: '서버 에러 메시지' })
        })
    })
};
