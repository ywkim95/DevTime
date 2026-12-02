// 현실적인 학습 회고 내용
export const reviewContents = [
  '오늘은 React 18의 새로운 기능들을 학습했다. Automatic Batching과 Concurrent Features의 동작 원리를 이해할 수 있었다. 특히 useTransition과 useDeferredValue의 차이점을 명확히 알 수 있어서 좋았다.',
  'TypeScript의 제네릭을 활용한 코드를 작성해보니 타입 안정성이 확실히 향상되는 것을 느꼈다. 특히 제네릭을 활용한 커스텀 훅을 만들 때 타입 추론이 잘 되는 것을 체감했다.',
  '백엔드 API 설계에 대해 학습했다. RESTful API 설계 원칙을 적용해보니 더 체계적이고 일관성 있는 API가 되었다. HTTP 상태 코드와 메서드의 올바른 사용법을 깨달았다.',
  '데이터베이스 쿼리 최적화에 대해 공부했다. 인덱스의 중요성을 다시 한번 깨달았고, EXPLAIN ANALYZE를 통해 쿼리 실행 계획을 분석하는 방법을 배웠다.',
  'Docker를 활용한 개발 환경 구축을 연습했다. 컨테이너화의 장점을 체감할 수 있었고, 멀티스테이지 빌드를 통해 이미지 크기를 최적화하는 방법을 배웠다.',
  'React의 Virtual DOM에 대해 깊이 이해했다. 실제 DOM 조작과의 차이점을 명확히 알 수 있었고, React의 렌더링 최적화 메커니즘을 이해할 수 있었다.',
  '상태 관리 라이브러리들을 비교 분석했다. Redux Toolkit, Zustand, Recoil의 장단점을 파악할 수 있었고, 각각의 사용 사례를 이해했다.',
  '웹 성능 최적화 기법들을 학습했다. 번들 크기 최적화와 코드 스플리팅의 중요성을 깨달았고, Core Web Vitals 지표를 개선하는 방법을 배웠다.',
  '테스트 주도 개발(TDD)에 대해 연습했다. 테스트 코드를 먼저 작성하는 습관의 중요성을 느꼈고, Jest와 React Testing Library를 활용한 테스트 작성법을 익혔다.',
  'CI/CD 파이프라인 구축에 대해 학습했다. GitHub Actions를 활용한 자동화된 배포 프로세스의 효율성을 체감했고, 테스트 자동화의 중요성을 깨달았다.',
  'React Native의 네비게이션 시스템을 학습했다. React Navigation을 활용한 스택 네비게이션과 탭 네비게이션의 구현 방법을 이해했다.',
  '마이크로서비스 아키텍처의 개념을 학습했다. 서비스 간 통신 방식과 데이터 일관성 유지 방법에 대해 깊이 이해할 수 있었다.',
  'AWS 서비스들을 활용한 클라우드 인프라 구축을 연습했다. EC2, RDS, S3 등 핵심 서비스들의 연동 방법을 배웠다.',
  'Kubernetes의 기본 개념을 학습했다. Pod, Service, Deployment의 역할과 관계를 이해했고, kubectl 명령어를 활용한 클러스터 관리법을 익혔다.',
  '웹 보안에 대해 학습했다. XSS, CSRF 공격 방어 방법과 JWT 토큰의 안전한 사용법에 대해 깊이 이해할 수 있었다.'
];

// 기술 스택 매핑 함수 (더 정교한 분류)
export const getTechStackMapping = (createdTechStacks: any[]) => {
  const frontendTechs = createdTechStacks.filter(tech =>
    ['React', 'Vue.js', 'TypeScript', 'JavaScript', 'HTML5', 'CSS3', 'Tailwind CSS', 'Next.js'].includes(tech.name)
  );
  const backendTechs = createdTechStacks.filter(tech =>
    ['Node.js', 'Express.js', 'PostgreSQL', 'Redis', 'Docker', 'Fastify', 'NestJS'].includes(tech.name)
  );
  const mobileTechs = createdTechStacks.filter(tech =>
    ['React Native', 'Flutter', 'Ionic', 'Swift', 'Kotlin'].includes(tech.name)
  );
  const devopsTechs = createdTechStacks.filter(tech =>
    ['AWS', 'Docker', 'Kubernetes', 'Jenkins', 'GitHub Actions', 'Terraform'].includes(tech.name)
  );
  const fullstackTechs = [...frontendTechs.slice(0, 6), ...backendTechs.slice(0, 6)];

  return [
    frontendTechs.slice(0, 5),   // 테스트 계정 (테스트계정)
    frontendTechs.slice(0, 8),  // 프론트엔드 개발자 (김프론트)
    backendTechs.slice(0, 8),   // 백엔드 개발자 (박백엔드)
    fullstackTechs.slice(0, 10), // 풀스택 개발자 (이풀스택)
    frontendTechs.slice(0, 5),  // 주니어 개발자 (최주니어)
    mobileTechs.slice(0, 6),   // 모바일 개발자 (정모바일)
    devopsTechs.slice(0, 8)    // 데브옵스 엔지니어 (윤데브옵스)
  ];
}; 