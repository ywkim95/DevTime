# Dev Time API

Dev Time 백엔드 API 연습용 프로젝트입니다. Docker로 로컬 서버를 띄우고 API 호출을 연습할 수 있습니다.

## 시작하기

### 1. 사전 요구사항

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) 설치

### 2. 서버 실행

```bash
docker compose up --build
```

최초 실행 시 DB 마이그레이션과 시드 데이터 생성 후 API 서버가 시작됩니다. (1~2분 소요될 수 있습니다)

### 3. API 문서 열기

브라우저에서 Swagger UI를 엽니다. `http://localhost:3000` 으로 접속해도 `/docs`로 이동합니다.

```
http://localhost:3000/docs
```

Swagger에서 API를 직접 호출해 볼 수 있습니다.

### 4. 동작 확인

```bash
curl http://localhost:3000/health
```

## 테스트 계정

시드 데이터에 포함된 계정으로 로그인해 API를 연습할 수 있습니다.

| 닉네임 | 이메일 | 비밀번호 |
|--------|--------|----------|
| 테스트계정 | test@example.com | TestAccount2024! |
| 김프론트 | kim.frontend@gmail.com | Frontend2024! |
| 박백엔드 | park.backend@naver.com | Backend2024! |
| 이풀스택 | lee.fullstack@daum.net | Fullstack2024! |
| 최주니어 | choi.junior@outlook.com | Junior2024! |
| 정모바일 | jung.mobile@icloud.com | Mobile2024! |
| 윤데브옵스 | yoon.devops@yahoo.com | DevOps2024! |

**로그인 예시:**

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"TestAccount2024!"}'
```

응답의 `accessToken`을 아래처럼 사용합니다.

```bash
curl http://localhost:3000/api/profile \
  -H "Authorization: Bearer <accessToken>"
```

## 자주 쓰는 명령어

```bash
docker compose up -d --build   # 백그라운드 실행
docker compose logs -f app     # 로그 확인
docker compose down            # 서버 중지
docker compose down -v && docker compose up --build   # 데이터 초기화 후 재시작
```

## 로컬 구성

| 서비스 | 포트 | 설명 |
|--------|------|------|
| app | 3000 | API 서버 |
| db | 5432 | PostgreSQL |
| redis | 6379 | Redis |
| localstack | 4566 | S3 (프로필 이미지 업로드, Presigned URL) |

## 프로젝트 구조

```
src/
├── server.ts          # 서버 진입점
├── routes/            # API 라우트
├── scripts/           # 시드·초기화 스크립트
└── utils/             # 유틸리티
docker/
├── entrypoint.sh      # Docker 시작 스크립트
└── localstack/        # S3 버킷 초기화
docker-compose.yml     # 로컬 실행 설정
Dockerfile
```

## 기술 스택

- Fastify, TypeScript
- PostgreSQL + Drizzle ORM
- Redis
- Swagger (`/docs`)
- LocalStack (S3)

## 소스 코드로 직접 실행 (선택)

Docker 대신 Node.js로 실행하려면 PostgreSQL, Redis, LocalStack을 먼저 띄운 뒤:

```bash
cp .env.example .env
npm install
npm run init:local
npm run dev
```

환경변수는 `.env.example`을 참고하세요.
