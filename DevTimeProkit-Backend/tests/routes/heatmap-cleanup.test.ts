import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { goals } from '../../src/db/schema/goals';
import { timers } from '../../src/db/schema/timers';
import { tasks } from '../../src/db/schema/tasks';
import { studyReviews } from '../../src/db/schema/study-reviews';
import { studyHeatmap } from '../../src/db/schema/study-heatmap';
import { hashPassword } from '../../src/utils/password';
import { eq } from 'drizzle-orm';
import { timerCache } from '../../src/config/redis';

describe('타이머 삭제 시 히트맵 데이터 동기화 테스트', () => {
    let accessToken: string;
    let userId: string;

    const testUser = {
        email: 'delete_timer_test@example.com',
        password: 'Test124!',
        nickname: 'deletetimeruser'
    };

    beforeAll(async () => {
        // 사용자 생성 및 로그인
        const hashedPassword = await hashPassword(testUser.password);
        const [user] = await db.insert(users).values({
            email: testUser.email,
            password: hashedPassword,
            nickname: testUser.nickname
        }).returning();
        userId = user.id;

        const loginResponse = await app.inject({
            method: 'POST',
            url: '/api/auth/login',
            payload: { email: testUser.email, password: testUser.password }
        });
        accessToken = JSON.parse(loginResponse.body).accessToken;
    });

    afterAll(async () => {
        // 데이터 정리
        await db.delete(studyHeatmap);
        await db.delete(tasks);
        await db.delete(studyReviews);
        await db.delete(timers);
        await db.delete(goals);
        await db.delete(users).where(eq(users.email, testUser.email));
    });

    beforeEach(async () => {
        await db.delete(studyHeatmap);
        await db.delete(tasks);
        await db.delete(studyReviews);
        await db.delete(timers);
        await db.delete(goals);
    });

    it('타이머를 삭제하면 히트맵 데이터도 차감되어야 함', async () => {
        // 1. 타이머 시작
        const startResponse = await app.inject({
            method: 'POST',
            url: '/api/timers',
            headers: { Authorization: `Bearer ${accessToken}` },
            payload: { todayGoal: '삭제 테스트 목표' }
        });
        const { timerId } = JSON.parse(startResponse.body);

        // DB 시간을 과거로 설정하여 유효성 검사 우회 (1시간 전)
        const now = new Date();
        await db.update(timers)
            .set({ startTime: new Date(now.getTime() - 3600000) })
            .where(eq(timers.id, timerId));
        await timerCache.invalidate(timerId);

        // 2. 타이머 종료 (1시간 학습 기록)
        // 3600000 ms = 1 hour
        const splitTimes = [{ date: now.toISOString(), timeSpent: 3600000 }];

        await app.inject({
            method: 'POST',
            url: `/api/timers/${timerId}/stop`,
            headers: { Authorization: `Bearer ${accessToken}` },
            payload: {
                review: '삭제 테스트용 회고입니다. 15자 이상이어야 합니다.', // 15자 이상
                splitTimes,
                tasks: []
            }
        });

        // 3. 히트맵 확인 (데이터가 있어야 함)
        const heatmapBefore = await app.inject({
            method: 'GET',
            url: '/api/heatmap',
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const resultBefore = JSON.parse(heatmapBefore.body);
        // 오늘 날짜 데이터 확인 (로컬 타임존 이슈 고려하여 날짜만 비교하거나, 응답의 첫번째 아이템 확인)
        const todayStatsBefore = resultBefore.heatmap[0]; // 테스트 환경에서는 오늘 데이터만 있을 것임
        expect(todayStatsBefore).toBeDefined();
        expect(todayStatsBefore.studyTimeHours).toBe(1); // 1시간

        // 3.5 학습 기록 확인 (데이터가 있어야 함)
        const studyLogBefore = await app.inject({
            method: 'GET',
            url: '/api/study-logs',
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const studyLogBodyBefore = JSON.parse(studyLogBefore.body);
        expect(studyLogBodyBefore.data.studyLogs).toHaveLength(1);

        // 4. 타이머 삭제
        const deleteResponse = await app.inject({
            method: 'DELETE',
            url: `/api/timers/${timerId}`,
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        expect(deleteResponse.statusCode).toBe(200);

        // 4.5 학습 기록 재확인 (데이터가 없어야 함)
        const studyLogAfter = await app.inject({
            method: 'GET',
            url: '/api/study-logs',
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const studyLogBodyAfter = JSON.parse(studyLogAfter.body);
        expect(studyLogBodyAfter.data.studyLogs).toHaveLength(0);

        // 5. 히트맵 재확인 (데이터가 사라지거나 0이어야 함)
        const heatmapAfter = await app.inject({
            method: 'GET',
            url: '/api/heatmap',
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const resultAfter = JSON.parse(heatmapAfter.body);
        const todayStatsAfter = resultAfter.heatmap[0];

        // 삭제되었으므로 없거나, 0이어야 함
        if (todayStatsAfter) {
            expect(todayStatsAfter.studyTimeHours).toBe(0);
        } else {
            expect(todayStatsAfter).toBeUndefined();
        }
    });
});
