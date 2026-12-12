const COMMUNITY = 'https://community-web.ccw.site';
import { md5 } from './utils.js';

const K_CURRENT = 'lc_current_oid';
const K_TOKEN = 'lc_token';
const K_USER = oid => `user_${oid}`;

export class AuthError extends Error {
  constructor(msg) { super(msg); this.name = 'AuthError'; }
}

export const getCurrentOid = () => localStorage.getItem(K_CURRENT);
export const setCurrentOid = oid => localStorage.setItem(K_CURRENT, oid);

export const getAuthToken = () => localStorage.getItem(K_TOKEN);
export const setAuthToken = token => localStorage.setItem(K_TOKEN, token);

export const clearLogin = () => {
  const oid = getCurrentOid();
  if (oid) localStorage.removeItem(K_USER(oid));
  localStorage.removeItem(K_CURRENT);
  localStorage.removeItem(K_TOKEN);
};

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

// 生成 a 头：md5('ccw' + body + b, secretKey)
function buildAHeader(body, secretKey) {
  const b = String(Date.now());
  const a = md5('ccw' + body + b, secretKey);
  return { a, b };
}

export async function authedFetch(url, body = '{}') {
  const oid = getCurrentOid();
  const token = getAuthToken();
  if (!oid || !token) throw new AuthError('未登录');

  let secretKey = getCachedKey(oid);
  if (!secretKey) {
    secretKey = await fetchSecretKey(token);
    setCachedKey(oid, secretKey);
  }

  const { a, b } = buildAHeader(body, secretKey);
  
  // 使用 Header 中的 Token 鉴权，避开 Cookie 拦截
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'Token': token,
      'a': a,
      'b': b
    },
    body,
  });
  const data = await res.json();

  if (isAuthFail(data)) {
    clearLogin();
    throw new AuthError('登录已失效');
  }
  return data;
}