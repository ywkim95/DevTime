import { Type } from '@sinclair/typebox';

/**
 * UUID 형식의 경로 파라미터 생성 헬퍼
 * @param name 파라미터 이름
 * @param description 파라미터 설명
 * @returns TypeBox 스키마
 * 
 * @example
 * params: UuidParam('studyLogId', '학습 기록 ID')
 */
export const UuidParam = (name: string, description: string) =>
    Type.Object({
        [name]: Type.String({
            format: 'uuid',
            description
        })
    });

/**
 * 문자열 경로 파라미터 생성 헬퍼
 * @param name 파라미터 이름
 * @param description 파라미터 설명
 * @returns TypeBox 스키마
 * 
 * @example
 * params: StringParam('userId', '사용자 ID')
 */
export const StringParam = (name: string, description: string) =>
    Type.Object({
        [name]: Type.String({ description })
    });
