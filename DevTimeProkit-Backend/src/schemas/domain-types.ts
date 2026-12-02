import { Type } from '@sinclair/typebox';
import { DateTimeString } from './common-types';

/**
 * 할 일 타입 (응답용, ID 포함)
 */
export const TaskType = Type.Object({
    id: Type.String({ description: '할 일 ID' }),
    content: Type.String({
        description: '할 일 내용',
        maxLength: 30
    }),
    isCompleted: Type.Boolean({ description: '완료 여부' })
});

/**
 * 할 일 입력 타입 (요청용, ID 없음)
 */
export const TaskInputType = Type.Object({
    content: Type.String({
        description: '할 일 내용 (30자 이내)',
        minLength: 1,
        maxLength: 30
    }),
    isCompleted: Type.Boolean({ description: '완료 여부' })
});

/**
 * 기술 스택 타입 (전체 정보)
 * DB schema의 serial(id)와 일치하도록 Number 타입 사용
 */
export const TechStackType = Type.Object({
    id: Type.Number({ description: '기술 스택 ID' }),
    name: Type.String({ description: '기술 스택 이름' }),
    createdAt: DateTimeString,
    updatedAt: DateTimeString
});

/**
 * 기술 스택 간단 타입 (ID와 이름만)
 * 프로필, 랭킹 등에서 사용
 */
export const TechStackSimpleType = Type.Object({
    id: Type.Number({ description: '기술 스택 ID' }),
    name: Type.String({ description: '기술 스택 이름' })
});

/**
 * 분할 시간 타입 (타이머용)
 */
export const SplitTimeType = Type.Object({
    date: DateTimeString,
    timeSpent: Type.Number({
        minimum: 0,
        description: '소요 시간 (밀리초)'
    })
});
