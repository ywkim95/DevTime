export const AUTH_MESSAGES = {
  ERROR: {
    INVALID_EMAIL: '유효하지 않은 이메일 형식입니다.',
    INVALID_PASSWORD: '비밀번호는 8자 이상, 영문과 숫자 조합이어야 합니다.',
    PASSWORD_MISMATCH: '비밀번호와 확인 값이 일치하지 않습니다.',
    DUPLICATE_EMAIL: '이메일이 중복됩니다. 다시 입력해주세요.',
    DUPLICATE_NICKNAME: '닉네임이 중복됩니다. 다시 입력해주세요.',
    DUPLICATE_BOTH: '닉네임과 이메일이 중복됩니다. 다시 입력해주세요',
    USER_NOT_FOUND: '등록되지 않은 이메일입니다.',
    INVALID_CREDENTIALS: '이메일 또는 비밀번호가 일치하지 않습니다.',
    INVALID_TOKEN: '유효하지 않은 토큰입니다.',
    ALREADY_LOGGED_OUT: '이미 로그아웃된 사용자입니다.',
    EXPIRED_TOKEN: '만료된 토큰입니다.',
    UNAUTHORIZED: '로그인이 필요합니다.',
    SESSION_EXPIRED: '다른 기기에서 로그인되어 세션이 만료되었습니다. 다시 로그인해주세요.',
    CONFIRM_FORCE_LOGIN: '다른 기기에서 로그인 중입니다. 강제 로그인하시겠습니까?',
    FORCE_LOGIN_SUCCESS: '강제 로그인이 완료되었습니다. 다른 기기에서 로그아웃되었습니다.',
  },
  SUCCESS: {
    SIGNUP: '회원가입이 완료되었습니다.',
    LOGIN: '로그인이 완료되었습니다.',
    LOGOUT: '로그아웃이 완료되었습니다.',
    TOKEN_REFRESHED: '토큰이 갱신되었습니다.',
    EMAIL_AVAILABLE: '사용 가능한 이메일입니다.',
    NICKNAME_AVAILABLE: '사용 가능한 닉네임입니다.'
  }
} as const;

export const UPLOAD_MESSAGES = {
  ERROR: {
    INVALID_MIME_TYPE: '지원하지 않는 파일 형식입니다. (jpg, png, gif만 가능)',
  }
} as const;

export const GOAL_MESSAGES = {
  ERROR: {
    GOAL_REQUIRED: '공부 목표는 필수 입력 항목입니다.',
    GOAL_TOO_LONG: '공부 목표는 30자 이내로 입력해주세요.',
    TASK_TOO_LONG: '할 일은 30자 이내로 입력해주세요.',
    NOT_FOUND: '해당 공부 목표를 찾을 수 없습니다.',
    UNAUTHORIZED: '이 목표에 접근할 권한이 없습니다.'
  },
  SUCCESS: {
    CREATED: '공부 목표와 할 일 목록이 저장되었습니다.'
  }
} as const;

export const TIMER_MESSAGES = {
  ERROR: {
    GOAL_NOT_FOUND: '해당 공부 목표를 찾을 수 없습니다.',
    TIMER_ALREADY_ACTIVE: '이미 진행 중인 타이머가 있습니다.',
    ANOTHER_GOAL_IN_PROGRESS: '다른 목표에 대한 타이머가 이미 진행 중입니다.',
    NO_ACTIVE_TIMER: '진행 중인 타이머가 없습니다.',
    UNAUTHORIZED: '타이머에 접근할 권한이 없습니다.',
    TIMER_COMPLETED: '이미 완료된 타이머입니다.',
    TIMER_ALREADY_RUNNING: '다른 기기에서 이미 타이머가 실행 중입니다.',
    TIMER_EXPIRED: '장시간 업데이트되지 않아 타이머가 종료되었습니다.',
    INVALID_TIMER: '유효하지 않은 타이머입니다.',
    TIMER_NOT_FOUND: '해당 타이머를 찾을 수 없습니다.',
    TIMER_OPERATION_IN_PROGRESS: '타이머 작업이 진행 중입니다. 잠시 후 다시 시도해주세요.',
    TIMER_START_FAILED: '타이머 시작에 실패했습니다.',
    INVALID_SPLIT_TIME: '입력한 공부 시간이 타이머 시작~종료 시간 범위를 넘어섰습니다. 시간을 다시 확인해 주세요.'
  },
  SUCCESS: {
    STARTED: '타이머가 시작되었습니다.',
    STOPPED: '타이머가 종료되었습니다.',
    UPDATED: '타이머가 업데이트되었습니다.',
    DELETED: '타이머가 초기화되었습니다.'
  }
} as const;

export const REVIEW_MESSAGES = {
  ERROR: {
    REVIEW_NOT_FOUND: '학습 회고를 찾을 수 없습니다.',
    REVIEW_TOO_SHORT: '학습 회고는 최소 15자 이상 작성해주세요.',
    REVIEW_TOO_LONG: '학습 회고는 최대 500자 이내로 작성해주세요.',
    REVIEW_REQUIRED: '학습 회고는 필수 입력 항목입니다.',
    UNAUTHORIZED: '회고에 접근할 권한이 없습니다.'
  },
  SUCCESS: {
    CREATED: '학습 회고가 저장되었습니다.',
    RETRIEVED: '학습 회고가 조회되었습니다.'
  }
} as const;

export const TASK_MESSAGES = {
  ERROR: {
    TASK_NOT_FOUND: '할 일을 찾을 수 없습니다.',
    TASK_TOO_LONG: '할 일은 30자를 초과할 수 없습니다.',
    UNAUTHORIZED_ACCESS: '해당 할 일에 대한 접근 권한이 없습니다.',
    GOAL_NOT_FOUND: '해당 공부 목표를 찾을 수 없습니다.',
    TASK_REQUIRED: '할 일 내용은 필수입니다.',
    TIMER_IN_PROGRESS: '타이머가 진행 중일 때는 할 일을 수정할 수 없습니다.',
    COMPLETED_REQUIRED: 'completed 필드는 필수입니다.',
    TIMER_COMPLETED: '이미 완료된 타이머입니다.',
    NO_ACTIVE_TIMER: '진행 중인 타이머가 없습니다.'
  },
  SUCCESS: {
    CREATED: '할 일 목록이 추가되었습니다.',
    UPDATED: '할 일이 수정되었습니다.',
    DELETED: '할 일이 삭제되었습니다.',
    TOGGLED: '할 일 상태가 변경되었습니다.',
    COMPLETED: '할 일이 완료되었습니다.',
    UNCOMPLETED: '할 일 완료가 취소되었습니다.',
    ALREADY_COMPLETED: '이미 완료된 할 일입니다.',
    ALREADY_UNCOMPLETED: '이미 미완료 상태인 할 일입니다.'
  }
} as const;