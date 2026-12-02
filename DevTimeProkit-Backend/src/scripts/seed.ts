import { initDb } from '../config/database';
import { users } from '../db/schema/users';
import { goals } from '../db/schema/goals';
import { tasks } from '../db/schema/tasks';
import { techStacks } from '../db/schema/tech-stacks';
import { profileTechStacks } from '../db/schema/profile-tech-stacks';
import { timers } from '../db/schema/timers';
import { studyReviews } from '../db/schema/timers';
import { profiles } from '../db/schema/profiles';
import { studyHeatmap } from '../db/schema/timers';
import { hashPassword } from '../utils/password';
import { eq } from 'drizzle-orm';

// 시드 데이터 import
import { webTechStacks } from './data/tech-stacks';
import { userData } from './data/users';
import { goalData, taskData } from './data/goals';
import { reviewContents, getTechStackMapping } from './data/study-records';

export async function seed() {
  try {
    console.log('🌱 시드 데이터 생성을 시작합니다...');

    // 데이터베이스 초기화
    const { db } = await initDb();

    // 1. 기술 스택 생성 (중복 방지)
    console.log('📚 기술 스택 데이터 생성 중...');
    const existingTechStacks = await db.select().from(techStacks);
    const existingTechStackNames = existingTechStacks.map(tech => tech.name);

    const newTechStacks = webTechStacks.filter(name => !existingTechStackNames.includes(name));

    let createdTechStacks = existingTechStacks;

    if (newTechStacks.length > 0) {
      const insertedTechStacks = await db
        .insert(techStacks)
        .values(newTechStacks.map(name => ({ name })))
        .returning();

      createdTechStacks = [...existingTechStacks, ...insertedTechStacks];
      console.log(`✅ ${insertedTechStacks.length}개의 새로운 기술 스택이 추가되었습니다.`);
    } else {
      console.log('✅ 모든 기술 스택이 이미 존재합니다.');
    }

    console.log(`📊 총 ${createdTechStacks.length}개의 기술 스택이 준비되었습니다.`);

    // 2. 사용자 및 프로필 생성 (중복 방지)
    console.log('👥 사용자 및 프로필 데이터 생성 중...');
    const createdUsers = [];
    const createdProfiles = [];

    for (const userInfo of userData) {
      // 기존 사용자 확인
      const existingUser = await db
        .select()
        .from(users)
        .where(eq(users.email, userInfo.email))
        .limit(1);

      if (existingUser.length > 0) {
        console.log(`⚠️ 사용자 ${userInfo.email}이(가) 이미 존재합니다. 건너뜁니다.`);
        continue;
      }

      const [user] = await db
        .insert(users)
        .values({
          email: userInfo.email,
          password: await hashPassword(userInfo.password),
          nickname: userInfo.nickname
        })
        .returning();

      const [profile] = await db
        .insert(profiles)
        .values({
          userId: user.id,
          career: userInfo.career,
          purpose: userInfo.studyPurpose,
          goal: userInfo.studyGoal,
          profileImage: null
        })
        .returning();

      createdUsers.push(user);
      createdProfiles.push(profile);
      console.log(`✅ 사용자 ${userInfo.nickname}이(가) 생성되었습니다.`);
    }

    if (createdUsers.length === 0) {
      console.log('⚠️ 생성할 새로운 사용자가 없습니다.');
      return;
    }

    console.log(`✅ ${createdUsers.length}명의 새로운 사용자가 생성되었습니다.`);

    // 3. 목표 및 할 일 생성
    console.log('🎯 목표 및 할 일 데이터 생성 중...');
    const createdGoals = [];
    const createdTasks = [];

    for (let i = 0; i < createdUsers.length; i++) {
      const user = createdUsers[i];

      // 각 사용자당 2-3개의 목표 생성
      const userGoals = goalData.slice(i * 2, (i + 1) * 2);

      for (const goalInfo of userGoals) {
        const [goal] = await db
          .insert(goals)
          .values({
            userId: user.id,
            title: goalInfo.title,
            description: goalInfo.description
          })
          .returning();

        createdGoals.push(goal);

        // 각 목표당 2-3개의 할 일 생성
        const userTasks = taskData.slice(0, 3);
        for (const taskInfo of userTasks) {
          const [task] = await db
            .insert(tasks)
            .values({
              goalId: goal.id,
              content: taskInfo.content
            })
            .returning();

          createdTasks.push(task);
        }
      }
    }

    console.log(`✅ ${createdGoals.length}개의 목표와 ${createdTasks.length}개의 할 일이 생성되었습니다.`);

    // 4. 사용자별 기술 스택 연결
    console.log('🔗 사용자별 기술 스택 연결 중...');
    const techStackMapping = getTechStackMapping(createdTechStacks);

    for (let i = 0; i < createdProfiles.length; i++) {
      const profile = createdProfiles[i];
      const userTechs = techStackMapping[i];

      for (const tech of userTechs) {
        await db
          .insert(profileTechStacks)
          .values({
            profileId: profile.id,
            techStackId: tech.id
          });
      }
    }

    console.log('✅ 사용자별 기술 스택이 연결되었습니다.');

    // 5. 학습 기록 생성 (과거 데이터)
    console.log('⏱️ 학습 기록 데이터 생성 중...');
    const now = new Date();
    const oneDay = 24 * 60 * 60 * 1000;

    for (let i = 0; i < createdUsers.length; i++) {
      const user = createdUsers[i];
      const userGoals = createdGoals.filter(goal => goal.userId === user.id);

      // 목표가 없는 사용자는 학습 기록 생성을 건너뜀
      if (userGoals.length === 0) {
        console.warn(`⚠️ 사용자 ${user.nickname || user.email}에게 할당된 목표가 없습니다. 학습 기록 생성을 건너뜁니다.`);
        continue;
      }

      // 학습 기록 생성 (김프론트는 1년치, 나머지는 30일치)
      const isKimFrontend = user.nickname === '김프론트';
      const daysToGenerate = isKimFrontend ? 365 : 30;

      console.log(`📅 ${user.nickname}에게 ${daysToGenerate}일치 학습 기록을 생성합니다...`);

      for (let day = 0; day < daysToGenerate; day++) {
        const studyDate = new Date(now.getTime() - (day * oneDay));

        const studyProbability = isKimFrontend ? 0.8 : 0.6;

        if (Math.random() > studyProbability) {
          continue; // 학습하지 않는 날
        }

        const numSessions = Math.floor(Math.random() * 2) + 1;
        let totalStudyMinutes = 0;

        for (let session = 0; session < numSessions; session++) {
          // 더 큰 값이 나오도록 세션 시간을 늘림
          const minMinutes = isKimFrontend ? 180 : 120;  // 김프론트: 3시간, 다른 유저: 2시간
          const maxMinutes = isKimFrontend ? 600 : 480;  // 김프론트: 10시간, 다른 유저: 8시간
          const sessionMinutes = Math.floor(Math.random() * (maxMinutes - minMinutes + 1)) + minMinutes;

          const startTime = new Date(studyDate.getTime() + (session * 30 * 60 * 1000));
          const endTime = new Date(startTime.getTime() + (sessionMinutes * 60 * 1000));

          const [timer] = await db
            .insert(timers)
            .values({
              userId: user.id,
              goalId: userGoals[Math.floor(Math.random() * userGoals.length)].id,
              startTime,
              endTime,
              totalTime: sessionMinutes * 60,
              isActive: false,
              splitTimes: []
            })
            .returning();

          totalStudyMinutes += sessionMinutes;

          // 학습 회고 생성 (김프론트는 70% 확률, 다른 유저는 50% 확률)
          const reviewProbability = isKimFrontend ? 0.7 : 0.5;
          if (Math.random() > reviewProbability) {
            await db
              .insert(studyReviews)
              .values({
                timerId: timer.id,
                content: reviewContents[Math.floor(Math.random() * reviewContents.length)]
              });
          }
        }

        // 타이머 데이터를 기반으로 히트맵 데이터 생성
        if (totalStudyMinutes > 0) {
          const totalStudySeconds = totalStudyMinutes * 60; // 분을 초로 변환
          await db
            .insert(studyHeatmap)
            .values({
              userId: user.id,
              date: studyDate,
              timeSpent: totalStudySeconds.toString()
            });
        }
      }
    }

    console.log('✅ 학습 기록 데이터가 생성되었습니다.');

    console.log('🎉 모든 시드 데이터가 성공적으로 생성되었습니다!');
    console.log(`📊 생성된 데이터 요약:`);
    console.log(`   - 기술 스택: ${createdTechStacks.length}개`);
    console.log(`   - 사용자: ${createdUsers.length}명`);
    console.log(`   - 목표: ${createdGoals.length}개`);
    console.log(`   - 할 일: ${createdTasks.length}개`);
    console.log(`   - 학습 기록: ${createdUsers.length * 30}일치`);

  } catch (error) {
    console.error('❌ 시드 데이터 생성 중 오류 발생:', error);
    throw error;
  }
}

// 단독 실행 시만 seed() 호출
if (require.main === module) {
  seed();
}
