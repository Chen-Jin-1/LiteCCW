import { h, go } from './utils.js';
import { getCurrentOid, getUserInfo, clearLogin, syncUserInfo } from './api.js';
import { renderHome } from './views/home.js';
import { renderLogin } from './views/login.js';
import { renderStudent } from './views/student.js';
import { render404 } from './views/404.js'; // 引入 404

const routes = {
  '/': renderHome,
  '/login': renderLogin,
};

function render() {
  const path = location.pathname;
  const app = document.getElementById('app');
  
  // 匹配 /student/{oid}
  const matchStudent = path.match(/^\/student\/([a-zA-Z0-9]+)$/);
  if (matchStudent) {
    const id = matchStudent[1];
    const isUid = id.length < 15; 
    app.replaceChildren(buildHeader(), renderStudent({ oid: isUid ? null : id, number: isUid ? id : null }));
    document.title = '个人主页 - LiteCCW'; // 这里先写死，拿到数据后再改
    syncUser();
    return;
  }

  // 匹配预设路由
  const view = routes[path];
  if (view) {
    app.replaceChildren(buildHeader(), view());
    if (path === '/') document.title = 'LiteCCW - 极致轻量的 CCW 前端';
    else if (path === '/login') document.title = '登录 - LiteCCW';
    else document.title = 'LiteCCW';
    syncUser();
  } else {
    // 404
    app.replaceChildren(buildHeader(), render404());
    document.title = '页面被吃了 - LiteCCW';
  }
}

// 提取公共的用户信息同步逻辑
function syncUser() {
  if (!getCurrentOid()) return;
  syncUserInfo().then(res => {
    if (!res && !getCurrentOid()) return render(); // 401 被登出重新渲染
    if (!res) return;

    const nameEl = document.querySelector('.lc-username');
    const imgEl = document.querySelector('.lc-avatar');
    const placeholderEl = document.querySelector('.lc-avatar-placeholder');
    
    if (nameEl && nameEl.textContent !== res.name) nameEl.textContent = res.name;
    if (imgEl && res.avatar && imgEl.src !== res.avatar) imgEl.src = res.avatar;
    if (placeholderEl && res.avatar) {
      const img = document.createElement('img');
      img.className = 'lc-avatar';
      img.src = res.avatar;
      img.alt = res.name;
      placeholderEl.replaceWith(img);
    }
  });
}

function buildHeader() {
  const oid = getCurrentOid();
  let rightArea;

  if (oid) {
    const { name, avatar } = getUserInfo();
    rightArea = h('div', { class: 'lc-user-menu' },
      h('a', { 
        href: `/student/${oid}`, 
        class: 'lc-avatar-btn', 
        onClick: e => { e.preventDefault(); go(`/student/${oid}`); } 
      },
        avatar 
          ? h('img', { src: avatar, class: 'lc-avatar', alt: name })
          : h('div', { class: 'lc-avatar-placeholder' }, (name || 'U')[0].toUpperCase()),
        h('span', { class: 'lc-username' }, name || '用户')
      ),
      h('div', { class: 'lc-dropdown' },
        h('a', { href: `/student/${oid}`, onClick: e => { e.preventDefault(); go(`/student/${oid}`); } }, '个人主页'),
        h('a', { href: '#', onClick: (e) => { 
          e.preventDefault(); 
          clearLogin(); 
          go('/'); 
        } }, '退出登录')
      )
    );
  } else {
    rightArea = h('button', { class: 'lc-btn-login', onClick: () => go('/login') }, '登录');
  }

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
    rightArea
  );
}

window.addEventListener('popstate', render);
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (a && !a.target) { e.preventDefault(); go(a.getAttribute('href')); }
});
render();