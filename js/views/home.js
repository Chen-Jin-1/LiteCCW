import { h, go } from '../utils.js';
import { getCurrentOid, getUserInfo } from '../api.js';

export function renderHome() {
  const oid = getCurrentOid();
  const { name } = getUserInfo();
  const isLoggedIn = !!oid;

  return h('div', { class: 'lc-home-page' },
    // 欢迎横幅
    h('div', { class: 'lc-home-hero' },
      h('h1', { class: 'lc-home-title' }, isLoggedIn ? `欢迎回来，${name}` : '欢迎来到 LiteCCW'),
      h('p', { class: 'lc-home-subtitle' }, 
        '一个极致轻量、快速、支持个性化定制的第三方 CCW 前端'
        + '\n（但还没做完' //////////////////////////////////////////
      ),
      h('div', { class: 'lc-home-actions' },
        isLoggedIn 
          ? h('button', { class: 'lc-btn-primary', style: 'width:auto; padding: 10px 24px; font-size: 15px;', onClick: () => go(`/student/${oid}`) }, '查看个人主页')
          : h('button', { class: 'lc-btn-primary', style: 'width:auto; padding: 10px 24px; font-size: 15px;', onClick: () => go('/login') }, '立即登录')
      )
    ),
    
    // 特性卡片区
    h('div', { class: 'lc-home-features' },
      featureCard('🚀', '极致轻量', '去除冗余依赖，首屏加载速度大幅提升。'),
      featureCard('🎨', '个性化定制', '支持主题色调整与动态效果，打造你的专属界面。'),
      featureCard('🔒', '安全开源', '代码完全开源，登录依赖本地脚本，不经过任何中转服务器。')
    )
  );
}

function featureCard(icon, title, desc) {
  return h('div', { class: 'lc-home-feature-card' },
    h('div', { class: 'lc-feature-icon' }, icon),
    h('h3', { class: 'lc-feature-title' }, title),
    h('p', { class: 'lc-feature-desc' }, desc)
  );
}