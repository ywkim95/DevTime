import { createClient } from 'redis';

interface DeviceInfo {
  userAgent?: string;
  ip?: string;
  lastLoginAt: string;
}

// 타이머 만료 시간 (테스트 환경: 10초, 프로덕션: 12분)
export const TIMER_EXPIRATION_MINUTES = process.env.NODE_ENV === 'test'
  ? 0.2
  : 12;

// Redis 클라이언트 생성
const redisClient = createClient({
  url: process.env.REDIS_URL,
  socket: {
    reconnectStrategy: (retries) => Math.min(retries * 50, 1000)
  }
});

redisClient.on('error', (err) => console.error('Redis Client Error', err));
redisClient.on('connect', () => console.log('Redis Client Connected'));

// 키 만료 이벤트를 구독할 subscriber 클라이언트
const subscriber = redisClient.duplicate();

// 연결 설정
async function connectRedis() {
  try {
    await redisClient.connect();
    await subscriber.connect();
    console.log('Redis 연결 성공');
  } catch (error) {
    console.error('Redis 연결 실패:', error);
    if (process.env.NODE_ENV === 'development') {
      throw error;
    }
  }
}

// Redis가 없어도 앱이 동작할 수 있도록 래퍼 함수 제공
export const redis = {
  get: async (key: string) => {
    try {
      return await redisClient.get(key);
    } catch (error) {
      console.error('Redis get 실패:', error);
      return null;
    }
  },

  set: async (key: string, value: string, options?: { EX?: number }) => {
    try {
      return await redisClient.set(key, value, options);
    } catch (error) {
      console.error('Redis set 실패:', error);
      return false;
    }
  },

  del: async (key: string) => {
    try {
      return await redisClient.del(key);
    } catch (error) {
      console.error('Redis del 실패:', error);
      return 0;
    }
  }
};

// 초기 연결 시도
connectRedis();

// 타이머 캐시 관련 메서드
export const timerCache = {
  setTimer: async (timerId: string, timerData: any) => {
    await redisClient.setEx(`timer:cache:${timerId}`, TIMER_EXPIRATION_MINUTES * 60, JSON.stringify(timerData));
  },

  getTimer: async (timerId: string) => {
    const cached = await redisClient.get(`timer:cache:${timerId}`);
    if (cached) return JSON.parse(cached);
    return null;
  },

  invalidate: async (timerId: string) => {
    await redisClient.del(`timer:cache:${timerId}`);
  }
};

// 타이머 만료 관련 메서드
export const redisTimer = {
  // 타이머 만료 설정
  setExpiration: async (timerId: string, expirationMinutes: number) => {
    const key = `timer:expiration:${timerId}`;
    await redisClient.setEx(key, expirationMinutes * 60, 'expired');
  },

  // 만료 이벤트 구독
  onExpire: async (callback: (timerId: string) => Promise<void>) => {
    await subscriber.subscribe('__keyevent@0__:expired', async (message) => {
      if (message.startsWith('timer:expiration:')) {
        const timerId = message.replace('timer:expiration:', '');
        await callback(timerId);
      }
    });
  },

  // 만료 설정 제거
  clearExpiration: async (timerId: string) => {
    const key = `timer:expiration:${timerId}`;
    await redisClient.del(key);
  }
};

// 활성 타이머 관리 메서드
export const activeTimerManager = {
  setActiveTimer: async (userId: string, timerId: string) => {
    const key = `active_timer:${userId}`;
    await redisClient.setEx(key, TIMER_EXPIRATION_MINUTES * 60, timerId);
  },

  getActiveTimer: async (userId: string) => {
    const key = `active_timer:${userId}`;
    return await redisClient.get(key);
  },

  removeActiveTimer: async (userId: string) => {
    const key = `active_timer:${userId}`;
    await redisClient.del(key);
  },

  // 분산 환경에서의 동시성 제어를 위한 락 획득
  acquireLock: async (userId: string): Promise<boolean> => {
    const lockKey = `timer_lock:${userId}`;
    // 3초 동안 락 획득 시도
    const acquired = await redisClient.set(lockKey, '1', {
      NX: true,
      EX: 3
    });
    return acquired === 'OK';
  },

  // 락 해제
  releaseLock: async (userId: string) => {
    const lockKey = `timer_lock:${userId}`;
    await redisClient.del(lockKey);
  }
};

// 세션 관리를 위한 메서드들
export const sessionManager = {
  /**
   * 사용자의 모든 세션을 무효화합니다.
   */
  async invalidateAllSessions(userId: string): Promise<void> {
    const key = `session:${userId}`;
    console.log('[Redis] 세션 무효화 시작:', { userId });

    const sessionData = await redisClient.get(key);
    if (sessionData) {
      await redisClient.del(key);
      console.log('[Redis] 세션 무효화 완료:', { userId });
    }
  },

  /**
   * 세션을 저장합니다.
   */
  async setSession(userId: string, refreshToken: string, deviceInfo: DeviceInfo): Promise<void> {
    await sessionManager.invalidateAllSessions(userId);  // 기존 세션 모두 무효화

    const key = `session:${userId}`;
    const session = {
      refreshToken,
      deviceInfo
    };

    console.log('[Redis] 세션 저장:', { userId, deviceInfo });
    await redisClient.set(key, JSON.stringify(session));
  },

  /**
   * 세션을 조회합니다.
   */
  async getSession(userId: string): Promise<{ refreshToken: string; deviceInfo: DeviceInfo } | null> {
    const key = `session:${userId}`;
    const sessionData = await redisClient.get(key);
    console.log('[Redis] 세션 조회:', { userId, exists: !!sessionData });

    if (!sessionData) {
      return null;
    }

    return JSON.parse(sessionData);
  },

  /**
   * 세션을 검증합니다.
   */
  async validateSession(userId: string, refreshToken: string): Promise<boolean> {
    const session = await sessionManager.getSession(userId);
    const isValid = session?.refreshToken === refreshToken;

    console.log('[Redis] 세션 검증:', {
      hasSession: !!session,
      isValid,
      reason: !session ? 'NO_SESSION' : !isValid ? 'TOKEN_MISMATCH' : 'VALID'
    });

    return isValid;
  },

  /**
   * 세션을 삭제합니다.
   */
  async removeSession(userId: string): Promise<void> {
    const key = `session:${userId}`;
    console.log('[Redis] 세션 삭제:', { userId });
    await redisClient.del(key);
  }
};

export { redisClient }; 