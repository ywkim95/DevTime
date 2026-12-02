import { FastifyError } from 'fastify';

export enum ErrorType {
  // 인증 관련
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',

  // 데이터 관련
  NOT_FOUND = 'NOT_FOUND',
  INVALID_INPUT = 'INVALID_INPUT',
  INVALID_DATE_RANGE = 'INVALID_DATE_RANGE',

  // 인프라 관련
  DATABASE_ERROR = 'DATABASE_ERROR',
  REDIS_CACHE_ERROR = 'REDIS_CACHE_ERROR',

  // 기타
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  UNKNOWN = 'UNKNOWN'
}

export const ErrorStatusMap: Record<ErrorType, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_INPUT: 400,
  INVALID_DATE_RANGE: 400,
  DATABASE_ERROR: 500,
  REDIS_CACHE_ERROR: 500,
  INTERNAL_SERVER_ERROR: 500,
  UNKNOWN: 500
};

export const ErrorMessageMap: Record<ErrorType, string> = {
  UNAUTHORIZED: '인증이 필요합니다.',
  FORBIDDEN: '접근 권한이 없습니다.',
  NOT_FOUND: '요청한 리소스를 찾을 수 없습니다.',
  INVALID_INPUT: '잘못된 입력입니다.',
  INVALID_DATE_RANGE: '잘못된 날짜 범위입니다.',
  DATABASE_ERROR: '데이터베이스 작업 중 오류가 발생했습니다.',
  REDIS_CACHE_ERROR: '캐시 작업 중 오류가 발생했습니다.',
  INTERNAL_SERVER_ERROR: '서버 내부 오류가 발생했습니다.',
  UNKNOWN: '알 수 없는 오류가 발생했습니다.'
};

export interface ErrorResponse {
  success: false;
  error: {
    type: ErrorType;
    message: string;
    details?: any;
  };
}

export interface AppError extends FastifyError {
  type: ErrorType;
  details?: any;
}

export function createError(
  type: ErrorType,
  details?: any,
  message?: string
): AppError {
  const error = new Error(message || ErrorMessageMap[type]) as AppError;
  error.type = type;
  error.statusCode = ErrorStatusMap[type];
  error.details = details;
  return error;
}

export function createErrorResponse(error: AppError): ErrorResponse {
  return {
    success: false,
    error: {
      type: error.type,
      message: error.message || ErrorMessageMap[error.type],
      details: process.env.NODE_ENV === 'development' ? error.details : undefined
    }
  };
}