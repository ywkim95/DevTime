import { Type } from '@sinclair/typebox';

/**
 * 페이지네이션 응답 타입
 * 목록 조회 API의 페이지네이션 정보
 */
export const PaginationType = Type.Object({
    currentPage: Type.Number({ description: '현재 페이지 번호' }),
    totalPages: Type.Number({ description: '전체 페이지 수' }),
    totalItems: Type.Number({ description: '전체 항목 수' }),
    hasNext: Type.Boolean({ description: '다음 페이지 존재 여부' }),
    hasPrev: Type.Boolean({ description: '이전 페이지 존재 여부' })
});

/**
 * 페이지네이션 쿼리스트링 타입
 * 목록 조회 API의 공통 쿼리 파라미터
 */
export const PaginationQuerystring = Type.Object({
    page: Type.Optional(Type.Number({
        minimum: 1,
        default: 1,
        description: '페이지 번호 (기본값: 1)'
    })),
    limit: Type.Optional(Type.Number({
        minimum: 1,
        maximum: 50,
        default: 10,
        description: '페이지당 항목 수 (기본값: 10, 최대: 50)'
    }))
});

/**
 * UUID 형식의 파라미터 타입
 * @param description 파라미터 설명
 */
export const UuidString = (description: string) =>
    Type.String({
        format: 'uuid',
        description
    });

/**
 * 날짜 문자열 타입 (YYYY-MM-DD)
 */
export const DateString = Type.String({
    format: 'date',
    description: '날짜 (YYYY-MM-DD 형식)',
    pattern: '^\\d{4}-\\d{2}-\\d{2}$'
});

/**
 * 날짜-시간 문자열 타입 (ISO 8601)
 */
export const DateTimeString = Type.String({
    format: 'date-time',
    description: '날짜 및 시간 (ISO 8601 형식)'
});
