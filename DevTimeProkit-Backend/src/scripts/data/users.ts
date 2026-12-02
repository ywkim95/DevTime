// 개발 경력 옵션 (기능 명세에 맞춤)
export const careerOptions = [
  '경력 없음',
  '0 - 3년',
  '4 - 7년',
  '8 - 10년',
  '11년 이상'
];

// 공부 목적 옵션 (기능 명세에 맞춤)
export const studyPurposeOptions = [
  '취업 준비',
  '이직 준비',
  '단순 개발 역량 향상',
  '회사 내 프로젝트 원활하게 수행',
  '기타'
];

/** 연습용 테스트 계정 */
export const TEST_ACCOUNT_USER = {
  email: 'test@example.com',
  nickname: '테스트계정',
  password: 'TestAccount2024!',
  career: careerOptions[0],
  studyPurpose: studyPurposeOptions[0],
  studyGoal: '테스트 및 데모용 계정'
} as const;

// 현실적인 사용자 데이터
export const userData = [
  TEST_ACCOUNT_USER,
  {
    email: 'kim.frontend@gmail.com',
    nickname: '김프론트',
    password: 'Frontend2024!',
    career: careerOptions[1], // 1-3년
    studyPurpose: studyPurposeOptions[2], // 단순 개발 역량 향상
    studyGoal: 'React와 TypeScript를 마스터해서 시니어 프론트엔드 개발자가 되기'
  },
  {
    email: 'park.backend@naver.com',
    nickname: '박백엔드',
    password: 'Backend2024!',
    career: careerOptions[2], // 4-7년
    studyPurpose: studyPurposeOptions[1], // 이직 준비
    studyGoal: '마이크로서비스 아키텍처를 이해하고 백엔드 아키텍트로 성장하기'
  },
  {
    email: 'lee.fullstack@daum.net',
    nickname: '이풀스택',
    password: 'Fullstack2024!',
    career: careerOptions[3], // 8-10년
    studyPurpose: studyPurposeOptions[3], // 회사 내 프로젝트 원활하게 수행
    studyGoal: '팀 리드로서 기술적 의사결정을 할 수 있는 능력 기르기'
  },
  {
    email: 'choi.junior@outlook.com',
    nickname: '최주니어',
    password: 'Junior2024!',
    career: careerOptions[0], // 경력 없음
    studyPurpose: studyPurposeOptions[0], // 취업 준비
    studyGoal: '웹 개발 기초를 탄탄히 다져서 좋은 회사에 취업하기'
  },
  {
    email: 'jung.mobile@icloud.com',
    nickname: '정모바일',
    password: 'Mobile2024!',
    career: careerOptions[1], // 1-3년
    studyPurpose: studyPurposeOptions[2], // 단순 개발 역량 향상
    studyGoal: 'React Native와 Flutter를 활용한 크로스 플랫폼 개발 마스터하기'
  },
  {
    email: 'yoon.devops@yahoo.com',
    nickname: '윤데브옵스',
    password: 'DevOps2024!',
    career: careerOptions[2], // 4-7년
    studyPurpose: studyPurposeOptions[1], // 이직 준비
    studyGoal: '클라우드 인프라와 CI/CD 파이프라인 구축 전문가가 되기'
  }
]; 