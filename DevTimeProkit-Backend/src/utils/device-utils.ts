/**
 * 기기 정보 파싱 유틸리티
 */

export interface ParsedDeviceInfo {
  deviceName: string;
  osName: string;
  browserName: string;
  isMobile: boolean;
  friendlyName: string;
}

/**
 * User-Agent 문자열을 파싱하여 친화적인 기기 정보를 반환합니다.
 */
export function parseUserAgent(userAgent: string): ParsedDeviceInfo {
  const ua = userAgent.toLowerCase();

  // OS 감지
  let osName = 'Unknown';
  if (ua.includes('windows')) osName = 'Windows';
  else if (ua.includes('macintosh') || ua.includes('mac os')) osName = 'macOS';
  else if (ua.includes('linux')) osName = 'Linux';
  else if (ua.includes('android')) osName = 'Android';
  else if (ua.includes('iphone') || ua.includes('ipad')) osName = 'iOS';

  // 브라우저 감지
  let browserName = 'Unknown';
  if (ua.includes('chrome') && !ua.includes('edg')) browserName = 'Chrome';
  else if (ua.includes('firefox')) browserName = 'Firefox';
  else if (ua.includes('safari') && !ua.includes('chrome')) browserName = 'Safari';
  else if (ua.includes('edg')) browserName = 'Edge';
  else if (ua.includes('opera')) browserName = 'Opera';

  // 모바일 감지
  const isMobile = ua.includes('mobile') || ua.includes('android') || ua.includes('iphone') || ua.includes('ipad');

  // 기기 이름 생성
  let deviceName = 'Unknown Device';
  if (ua.includes('iphone')) deviceName = 'iPhone';
  else if (ua.includes('ipad')) deviceName = 'iPad';
  else if (ua.includes('android')) deviceName = 'Android Device';
  else if (ua.includes('windows')) deviceName = 'Windows PC';
  else if (ua.includes('macintosh')) deviceName = 'Mac';
  else if (ua.includes('linux')) deviceName = 'Linux PC';

  // 친화적인 이름 생성
  const friendlyName = isMobile
    ? `${deviceName} (${browserName})`
    : `${deviceName} - ${browserName}`;

  return {
    deviceName,
    osName,
    browserName,
    isMobile,
    friendlyName
  };
}

/**
 * IP 주소를 마스킹하여 개인정보를 보호합니다.
 */
export function maskIPAddress(ip: string): string {
  if (!ip) return 'Unknown';

  // IPv4 주소 마스킹 (마지막 옥텟만 표시)
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
    }
  }

  // IPv6 주소 마스킹 (처음 4자리만 표시)
  if (ip.includes(':')) {
    const parts = ip.split(':');
    if (parts.length > 4) {
      return `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3]}:xxxx:xxxx:xxxx:xxxx`;
    }
  }

  return ip;
}

/**
 * 날짜를 친화적인 형식으로 포맷합니다.
 */
export function formatLastLoginDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return '방금 전';
    if (diffMinutes < 60) return `${diffMinutes}분 전`;
    if (diffHours < 24) return `${diffHours}시간 전`;
    if (diffDays < 7) return `${diffDays}일 전`;

    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (error) {
    return '알 수 없음';
  }
}

/**
 * 기기 정보를 종합하여 사용자 친화적인 메시지를 생성합니다.
 */
export function createDeviceInfoMessage(deviceInfo: {
  userAgent?: string;
  ip?: string;
  lastLoginAt: string;
}): string {
  const parsed = parseUserAgent(deviceInfo.userAgent || '');
  const maskedIP = maskIPAddress(deviceInfo.ip || '');
  const lastLogin = formatLastLoginDate(deviceInfo.lastLoginAt);

  return `기기: ${parsed.friendlyName}\n` +
    `IP 주소: ${maskedIP}\n` +
    `마지막 로그인: ${lastLogin}`;
}
