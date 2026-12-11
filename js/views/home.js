import { h, go } from '../utils.js';

export function renderHome() {
  return h('div', { class: 'lc-main' },
    h('h1', { style: 'font-size:20px;margin:0 0 8px' }, '首页'),
    h('p', { style: 'color:var(--lc-text-secondary);font-size:14px' },
      'LiteCCW 骨架已就绪。作品列表、个性化排序等模块在此挂载。'),
  );
}