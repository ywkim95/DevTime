import { initDb } from '../config/database';
import { users } from '../db/schema/users';
import { goals } from '../db/schema/goals';
import { tasks } from '../db/schema/tasks';
import { techStacks } from '../db/schema/tech-stacks';
import { profileTechStacks } from '../db/schema/profile-tech-stacks';
import { timers } from '../db/schema/timers';
import { studyReviews } from '../db/schema/study-reviews';
import { profiles } from '../db/schema/profiles';
import { studyHeatmap } from '../db/schema/study-heatmap';

export async function checkSeed() {
  try {
    console.log('🔍 시드 데이터 확인을 시작합니다...');

    // 데이터베이스 초기화
    const { db } = await initDb();

    // 1. 기술 스택 확인
    console.log('\n📚 기술 스택 데이터 확인 중...');
    const techStacksCount = await db.select().from(techStacks);
    console.log(`✅ 기술 스택: ${techStacksCount.length}개`);

    // 2. 사용자 확인
    console.log('\n👥 사용자 데이터 확인 중...');
    const usersCount = await db.select().from(users);
    console.log(`✅ 사용자: ${usersCount.length}명`);

    // 3. 프로필 확인
    console.log('\n👤 프로필 데이터 확인 중...');
    const profilesCount = await db.select().from(profiles);
    console.log(`✅ 프로필: ${profilesCount.length}개`);

    // 4. 목표 확인
    console.log('\n🎯 목표 데이터 확인 중...');
    const goalsCount = await db.select().from(goals);
    console.log(`✅ 목표: ${goalsCount.length}개`);

    // 5. 할 일 확인
    console.log('\n📝 할 일 데이터 확인 중...');
    const tasksCount = await db.select().from(tasks);
    console.log(`✅ 할 일: ${tasksCount.length}개`);

    // 6. 프로필 기술 스택 연결 확인
    console.log('\n🔗 프로필-기술스택 연결 확인 중...');
    const profileTechStacksCount = await db.select().from(profileTechStacks);
    console.log(`✅ 프로필-기술스택 연결: ${profileTechStacksCount.length}개`);

    // 7. 타이머 확인
    console.log('\n⏱️ 타이머 데이터 확인 중...');
    const timersCount = await db.select().from(timers);
    console.log(`✅ 타이머: ${timersCount.length}개`);

    // 8. 학습 회고 확인
    console.log('\n📖 학습 회고 데이터 확인 중...');
    const reviewsCount = await db.select().from(studyReviews);
    console.log(`✅ 학습 회고: ${reviewsCount.length}개`);

    // 9. 히트맵 데이터 확인
    console.log('\n📊 히트맵 데이터 확인 중...');
    const heatmapCount = await db.select().from(studyHeatmap);
    console.log(`✅ 히트맵: ${heatmapCount.length}개`);

    // 10. 데이터 요약
    console.log('\n📊 시드 데이터 확인 완료!');
    console.log('='.repeat(50));
    console.log(`📚 기술 스택: ${techStacksCount.length}개`);
    console.log(`👥 사용자: ${usersCount.length}명`);
    console.log(`👤 프로필: ${profilesCount.length}개`);
    console.log(`🎯 목표: ${goalsCount.length}개`);
    console.log(`📝 할 일: ${tasksCount.length}개`);
    console.log(`🔗 프로필-기술스택 연결: ${profileTechStacksCount.length}개`);
    console.log(`⏱️ 타이머: ${timersCount.length}개`);
    console.log(`📖 학습 회고: ${reviewsCount.length}개`);
    console.log(`📊 히트맵: ${heatmapCount.length}개`);
    console.log('='.repeat(50));

    // 최소 데이터 존재 여부 확인
    const hasMinimumData =
      techStacksCount.length > 0 &&
      usersCount.length > 0 &&
      profilesCount.length > 0;

    if (hasMinimumData) {
      console.log('\n✅ 시드 데이터가 정상적으로 생성되었습니다!');
    } else {
      console.log('\n⚠️ 시드 데이터가 부족합니다. `npm run seed`를 실행해주세요.');
    }

  } catch (error) {
    console.error('❌ 시드 데이터 확인 중 오류 발생:', error);
    throw error;
  }
}

// 단독 실행 시만 checkSeed() 호출
if (require.main === module) {
  checkSeed();
} 