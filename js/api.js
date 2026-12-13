const COMMUNITY = 'https://community-web.ccw.site';
import { md5 } from './utils.js';

const K_CURRENT = 'lc_current_oid';
const K_TOKEN = 'lc_token';
const K_USER = oid => `user_${oid}`;
const K_NAME = 'lc_user_name';
const K_AVATAR = 'lc_user_avatar';

export class AuthError extends Error {
  constructor(msg) { super(msg); this.name = 'AuthError'; }
}

export const getCurrentOid = () => localStorage.getItem(K_CURRENT);
export const setCurrentOid = oid => localStorage.setItem(K_CURRENT, oid);

export const getAuthToken = () => localStorage.getItem(K_TOKEN);
export const setAuthToken = token => localStorage.setItem(K_TOKEN, token);

const isAuthFail = data => data?.code === '1092401' || data?.status === 401;

function getCachedKey(oid) { return localStorage.getItem(K_USER(oid)); }
function setCachedKey(oid, key) { localStorage.setItem(K_USER(oid), key); }

// health/check 取 secretKey，带上 Token Header
async function fetchSecretKey(token) {
  const res = await fetch(`${COMMUNITY}/health/check`, {
    headers: token ? { 'Token': token } : {},
    method: 'post',
    body: '{}',
  });
  const data = await res.json();
  if (!data.body || !Array.isArray(data.body)) {
    throw new Error('SecretKey 获取失败');
  }
  return data.body
    .map(({ traceId }) => traceId[parseInt(traceId[0], 16) + 1])
    .reverse()
    .join('');
}

// 暴露给 login.js 调用的方法，登录成功后主动缓存
export async function cacheSecretKey(oid, token) {
  try {
    const secretKey = await fetchSecretKey(token);
    setCachedKey(oid, secretKey);
    return true;
  } catch (e) {
    return false;
  }
}

function buildAHeader(body, secretKey) {
  const b = String(Date.now());
  const a = md5('ccw' + body + b, secretKey);
  return { a, b };
}

export async function authedFetch(url, body = '{}') {
  const oid = getCurrentOid();
  const token = getAuthToken();
  let secretKey;

  if (token) {
    secretKey = getCachedKey(oid);
    if (!secretKey) {
      secretKey = await fetchSecretKey(token);
      setCachedKey(oid, secretKey);
    }
  } else secretKey = '0025dd49';

  const { a, b } = buildAHeader(body, secretKey);
  
  const headers = { 'content-type': 'application/json', 'a': a, 'b': b };
  if (token) headers['Token'] = token;
  else headers['Guest-Id'] = 'LiteCCW';

  const res = await fetch(url, { method: 'POST', headers, body });
  const data = await res.json();

  // 如果已登录却返回了 401，说明 Token 失效
  if (token && isAuthFail(data)) {
    clearLogin();
    throw new AuthError('登录已失效');
  }
  
  return data;
}

export async function syncUserInfo() {
  const token = localStorage.getItem('lc_token');
  if (!token) return null;

  try {
    const res = await fetch('https://community-web.ccw.site/students/self/detail', {
      method: 'POST',
      headers: { 
        'content-type': 'application/json',
        'Token': token
      },
      body: '{}'
    });
    const data = await res.json();
    
    // 如果 Token 过期
    if (data.code === '1092401' || data.status === 401) {
      clearLogin();
      return null;
    }
    
    if (data?.body?.oid) {
      const { name, avatar } = data.body;
      setUserInfo(name, avatar);
      return { name, avatar, body: data.body };
    }
  } catch (e) {
    console.error('同步用户信息失败', e);
  }
  return null;
}

export const getUserInfo = () => ({
  name: localStorage.getItem(K_NAME) || '',
  avatar: localStorage.getItem(K_AVATAR) || '',
});
export const setUserInfo = (name, avatar) => {
  if (name) localStorage.setItem(K_NAME, name);
  if (avatar) localStorage.setItem(K_AVATAR, avatar);
};

export const clearLogin = () => {
  const oid = getCurrentOid();
  if (oid) localStorage.removeItem(K_USER(oid));
  localStorage.removeItem(K_CURRENT);
  localStorage.removeItem(K_TOKEN);
  localStorage.removeItem(K_NAME);
  localStorage.removeItem(K_AVATAR);
};