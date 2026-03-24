export type AnalyticsEventType = 
  | 'pageView' 
  | 'imageUpload' 
  | 'nameInput'
  | 'fontOpened'
  | 'generateClick'
  | 'previewReached'
  | 'urlGenerate'
  | 'copyClick'
  | 'errorUpload'
  | 'errorGenerate'
  | 'errorInput'
  | 'errorCopy';

export interface AnalyticsEvent {
  type: AnalyticsEventType;
  font?: string;
  count?: number;
  position?: string;
  color?: string;
  source?: string;
  bannerId?: string;
  isNewUser?: boolean;
  timestamp: number;
  sessionId: string;
}

interface AnalyticsData {
  events: AnalyticsEvent[];
}

const STORAGE_KEY = 'ai_icon_analytics_v16'; // バナー分析対応のためv16へ

export const getAnalytics = (): AnalyticsData => {
  const data = localStorage.getItem(STORAGE_KEY);
  if (data) return JSON.parse(data);
  return { events: [] };
};

export const saveAnalytics = (data: AnalyticsData) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

const getSessionId = () => {
  let sid = sessionStorage.getItem('ai_icon_session_id');
  if (!sid) {
    sid = Math.random().toString(36).substring(2, 10);
    sessionStorage.setItem('ai_icon_session_id', sid);
  }
  return sid;
};

const getUserId = () => {
  let uid = localStorage.getItem('ai_icon_user_id');
  if (!uid) {
    uid = 'user_' + Math.random().toString(36).substring(2, 10);
    localStorage.setItem('ai_icon_user_id', uid);
    sessionStorage.setItem('ai_icon_is_new_user', 'true');
  }
  return uid;
};

export const trackEvent = (type: AnalyticsEventType, data?: { 
  font?: string, 
  count?: number, 
  position?: string, 
  color?: string, 
  source?: string,
  bannerId?: string 
}) => {
  const sessionKey = `ai_icon_tracked_v16_${type}`;
  if (sessionStorage.getItem(sessionKey)) return; // 1ブラウザセッションにつき1回だけ計測

  sessionStorage.setItem(sessionKey, 'true');
  const sessionId = getSessionId();
  getUserId(); // ユーザー生成チェック
  const isNewUser = sessionStorage.getItem('ai_icon_is_new_user') === 'true';
  const bannerId = data?.bannerId || sessionStorage.getItem('ai_icon_banner_id') || undefined;

  const analyticsData = getAnalytics();
  analyticsData.events.push({ 
    type, 
    font: data?.font, 
    count: data?.count, 
    position: data?.position, 
    color: data?.color, 
    source: data?.source, 
    bannerId,
    isNewUser,
    timestamp: Date.now(), 
    sessionId 
  });
  saveAnalytics(analyticsData);
};
