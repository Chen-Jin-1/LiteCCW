import { h, go } from './utils.js';
import { renderHome } from './views/home.js';
import { renderLogin } from './views/login.js';

const routes = {
  '/': renderHome,
  '/login': renderLogin,
};

function render() {
  const path = location.pathname;
  const view = routes[path] || routes['/'];
  const app = document.getElementById('app');
  const content = view();
  app.replaceChildren(buildHeader(), content);
}

function buildHeader() {
  return h('header', { class: 'lc-header' },
    h('a', {
      href: '/', class: 'lc-logo',
      onClick: e => { e.preventDefault(); go('/'); },
      style: 'display:flex;align-items:center;gap:8px;text-decoration:none;',
    },
      h('img', { src: '/assets/logo.svg', alt: '', width: 32, height: 32 }),
      h('span', {}, 'LiteCCW'),
    ),
    h('nav', {},
      h('a', {
        href: '/', class: location.pathname === '/' ? 'active' : '',
        onClick: e => { e.preventDefault(); go('/'); },
      }, '首页'),
    ),
    h('button', { class: 'lc-btn-login', onClick: () => go('/login') }, '登录'),
  );
}

window.addEventListener('popstate', render);
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (a && !a.target) { e.preventDefault(); go(a.getAttribute('href')); }
});
render();