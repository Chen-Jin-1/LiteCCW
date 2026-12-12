import { h, go } from '../utils.js';

export function render404() {
  const wrap = h('div', { class: 'lc-404-wrap' },
    h('h1', { class: 'lc-404-code' }, '404'),
    h('h2', { class: 'lc-404-title' }, '页面被开发者吃掉了'),
    h('p', { class: 'lc-404-desc' }, '你访问的页面不存在'),
    h('button', { 
      class: 'lc-btn-primary', 
      style: 'width:auto; padding: 10px 32px; margin-top: 24px; border-radius: 24px;',
      onClick: () => go('/') 
    }, '回到首页')
  );

  return wrap;
}