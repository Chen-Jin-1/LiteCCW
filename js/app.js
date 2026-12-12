import { h, go } from './utils.js';
import { getCurrentOid, getUserInfo, clearLogin, syncUserInfo } from './api.js';
import { renderHome } from './views/home.js';
import { renderLogin } from './views/login.js';
import { renderStudent } from './views/student.js'; // 引入

const routes = {
  '/': renderHome,
  '/login': renderLogin,
};

function render() {
  const path = location.pathname;
  const app = document.getElementById('app');
  
  // 匹配 /student/{oid} 或 /student/{number}
  const matchStudent = path.match(/^\/student\/([a-zA-Z0-9]+)$/);
  if (matchStudent) {
    const id = matchStudent[1];
    // 简单判断：CCW 的 OID 一般是 24 位十六进制，UID 是 9 位数字
    // 或者统一传参给 renderStudent 内部处理
    const isOid = id.length === 24; 
    app.replaceChildren(buildHeader(), renderStudent({ oid: isOid ? id : null, number: isOid ? null : id }));
    return;
  }

  const view = routes[path] || routes['/'];
  app.replaceChildren(buildHeader(), view());

  // 异步同步最新用户信息
  if (getCurrentOid()) {
    syncUserInfo().then(res => {
      if (!res) {
        // 如果 401 被登出，重新渲染 header
        if (!getCurrentOid()) render();
        return;
      }
      
      // 局部更新头像和昵称的 DOM
      const nameEl = document.querySelector('.lc-username');
      const imgEl = document.querySelector('.lc-avatar');
      const placeholderEl = document.querySelector('.lc-avatar-placeholder');
      
      if (nameEl && nameEl.textContent !== res.name) {
        nameEl.textContent = res.name;
      }
      if (imgEl && res.avatar && imgEl.src !== res.avatar) {
        imgEl.src = res.avatar;
      }
      // 如果之前没头像，现在有了，需要替换
      if (placeholderEl && res.avatar) {
        const img = document.createElement('img');
        img.className = 'lc-avatar';
        img.src = res.avatar;
        img.alt = res.name;
        placeholderEl.replaceWith(img);
      }
    });
  }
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