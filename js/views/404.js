import { h, go } from '../utils.js';

export function render404() {
  const wrap = h('div', { class: 'lc-404-wrap' },
    h('h1', { class: 'lc-404-code' }, '404'),
    h('h2', { class: 'lc-404-title' }, '页面被开发者吃了'),
    h('p', { class: 'lc-404-desc' }, '你访问的页面不存在，或者已经被移动到其他地方了。'),
    
    h('div', { style: 'display: flex; gap: 12px; margin-top: 24px;' },
      h('button', { 
        class: 'lc-btn-primary', 
        style: 'width: auto; padding: 10px 24px; margin-top: 0;',
        onClick: () => history.back() 
      }, '返回上一页'),
      
      h('button', { 
        class: 'lc-btn-secondary', 
        style: 'padding: 10px 24px;',
        onClick: () => go('/') 
      }, '返回首页')
    )
  );

  return wrap;
}