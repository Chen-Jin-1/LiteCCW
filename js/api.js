const COMMUNITY = 'https://community-web.ccw.site';
const SSO = 'https://sso.ccw.site';

import { md5 } from './utils.js';

const K_CURRENT = 'lc_current_oid';
const K_USER = oid => `user_${oid}`;

export class AuthError extends Error {
  constructor(msg) { super(msg); this.name = 'AuthError'; }
}

export const getCurrentOid = () => localStorage.getItem(K_CURRENT);
export const setCurrentOid = oid => localStorage.setItem(K_CURRENT, oid);

export const clearLogin = () => {
  const oid = getCurrentOid();
  if (oid) localStorage.removeItem(K_USER(oid));
  localStorage.removeItem(K_CURRENT);
};

const isAuthFail = data =>
  data?.code === '1092401' || data?.status === 401;

function getCachedKey(oid) {
  return localStorage.getItem(K_USER(oid));
}
function setCachedKey(oid, key) {
  localStorage.setItem(K_USER(oid), key);
}

// health/check 取 secretKey：traceId[parseInt(traceId[0],16)+1] 逆序拼接
async function fetchSecretKey() {
  const res = await fetch(`${COMMUNITY}/health/check`, { credentials: 'include' });
  const data = await res.json();
  return data.body
    .map(({ traceId }) => traceId[parseInt(traceId[0], 16) + 1])
    .reverse()
    .join('');
}

// 生成 a 头：md5('ccw' + body + b, secretKey)，b 为时间戳
function buildAHeader(body, secretKey) {
  const b = String(Date.now());
  const a = md5('ccw' + body + b, secretKey);
  return { a, b };
}

export async function loginByPassword(loginKey, password) {
  const res = await fetch(`${SSO}/web/auth/login-by-password`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      loginKey,
      password,
      clientCode: 'STUDY_COMMUNITY',
      extra: JSON.stringify({
        device: localStorage.getItem('lc_device') || 'LiteCCW',
        browser: navigator.userAgent,
      }),
    }),
  });
  return res.json();
}

export async function authedFetch(url, body = '{}') {
  const oid = getCurrentOid();
  if (!oid) throw new AuthError('未登录');

  let secretKey = getCachedKey(oid);
  if (!secretKey) {
    secretKey = await fetchSecretKey();
    setCachedKey(oid, secretKey);
  }

  const { a, b } = buildAHeader(body, secretKey);
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      a,
      b,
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

export async function selfDetail() {
  const res = await fetch(`${COMMUNITY}/students/self/detail`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  return res.json();
}