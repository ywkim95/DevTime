# 시드 데이터

`docker compose up` 실행 시 자동으로 생성됩니다. 수동 실행:

```bash
npm run init:local   # 마이그레이션 + 시드
npm run seed         # 시드만 실행
```

## 테스트 계정

| 닉네임 | 이메일 | 비밀번호 |
|--------|--------|----------|
| 테스트계정 | test@example.com | TestAccount2024! |
| 김프론트 | kim.frontend@gmail.com | Frontend2024! |
| 박백엔드 | park.backend@naver.com | Backend2024! |
| 이풀스택 | lee.fullstack@daum.net | Fullstack2024! |
| 최주니어 | choi.junior@outlook.com | Junior2024! |
| 정모바일 | jung.mobile@icloud.com | Mobile2024! |
| 윤데브옵스 | yoon.devops@yahoo.com | DevOps2024! |

## 생성되는 데이터

- 기술 스택 70개
- 사용자 7명 (프로필, 목표, 할 일 포함)
- 사용자별 학습 기록 (김프론트 365일, 나머지 30일 — 타이머, 히트맵, 회고)

## 파일 구조

```
src/scripts/
├── init-local.ts    # 마이그레이션 + 시드
├── seed.ts
└── data/
    ├── users.ts
    ├── goals.ts
    ├── tech-stacks.ts
    └── study-records.ts
```
