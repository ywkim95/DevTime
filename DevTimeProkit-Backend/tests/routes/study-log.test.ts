import { app } from '../setup';
import { db } from '../../src/config/database';
import { users } from '../../src/db/schema/users';
import { goals } from '../../src/db/schema/goals';
import { timers } from '../../src/db/schema/timers';
import { tasks } from '../../src/db/schema/tasks';
import { studyReviews } from '../../src/db/schema/study-reviews';
import { hashPassword } from '../../src/utils/password';
import { eq } from 'drizzle-orm';

describe('학습 기록(Study Log) API 통합 테스트', () => {
    let accessToken: string;
    let userId: string;

    const testUser = {
        email: 'studylog.test@example.com',
        password: 'Test124!',
        nickname: 'studyloguser'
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
        await db.delete(tasks);
        await db.delete(studyReviews);
        await db.delete(timers);
        await db.delete(goals);
        await db.delete(users).where(eq(users.email, testUser.email));
    });

    beforeEach(async () => {
        await db.delete(tasks);
        await db.delete(studyReviews);
        await db.delete(timers);
        await db.delete(goals);
    });

    describe('GET /api/study-logs', () => {
        it('진행 중인 타이머는 학습 기록 목록에 나타나지 않아야 함', async () => {
            // 1. 타이머 시작 (활성 상태)
            const startResponse = await app.inject({
                method: 'POST',
                url: '/api/timers',
                headers: { Authorization: `Bearer ${accessToken}` },
                payload: { todayGoal: '진행 중인 목표' }
            });
            const { timerId } = JSON.parse(startResponse.body);

            // 2. 학습 기록 목록 조회 -> 비어있어야 함
            const listResponse1 = await app.inject({
                method: 'GET',
                url: '/api/study-logs',
                headers: { Authorization: `Bearer ${accessToken}` }
            });
            const body1 = JSON.parse(listResponse1.body);
            expect(body1.data.studyLogs).toHaveLength(0);
            expect(body1.data.pagination.totalItems).toBe(0);

            // 3. 타이머 종료
            await app.inject({
                method: 'POST',
                url: `/api/timers/${timerId}/stop`,
                headers: { Authorization: `Bearer ${accessToken}` },
                payload: {
                    review: '테스트 회고입니다. 15자 이상이어야 합니다.',
                    splitTimes: [],
                    tasks: []
                }
            });

            // 4. 학습 기록 목록 조회 -> 1개 있어야 함
            const listResponse2 = await app.inject({
                method: 'GET',
                url: '/api/study-logs',
                headers: { Authorization: `Bearer ${accessToken}` }
            });
            const body2 = JSON.parse(listResponse2.body);
            expect(body2.data.studyLogs).toHaveLength(1);
            expect(body2.data.studyLogs[0].todayGoal).toBe('진행 중인 목표');
        });
    });
});
