import { h, $, go, closeModal } from '../utils.js';
import { setCurrentOid, AuthError } from '../api.js';

const hasEnhancer = !!window.liteccwEnhancer?.isReady;
const hasAccountMgr = typeof window.accountManager?.listAccounts === 'function';

const tabDefs = [
  ...(hasAccountMgr ? [{ id: 'account', label: '选择账号' }] : []),
  ...(hasEnhancer ? [
    { id: 'password', label: '账号密码' },
    { id: 'token', label: 'Token' },
    { id: 'sms', label: '手机验证' },
  ] : hasAccountMgr ? [{ id: 'password', label: '账号密码' }] : []),
];
let currentTab = tabDefs[0]?.id;

export function renderLogin() {
  const wrap = h('div', { class: 'lc-login-wrap' });
  const card = h('div', { class: 'lc-card' },
    h('h1', {}, '登录 LiteCCW'),
    h('p', { class: 'lc-sub' }, hasEnhancer || hasAccountMgr
      ? '通过 CCW 官方接口认证。'
      : '登录需要安装 LiteCCW 增强脚本或账号管理器。'),
  );

  if (!tabDefs.length) {
    card.append(h('div', { class: 'lc-agreement' },
      '登录即视为同意 ',
      h('a', { href: 'https://www.ccw.site/agreement/user', target: '_blank', rel: 'noopener' }, 'CCW 用户协议'),
      '、',
      h('a', { href: 'https://www.ccw.site/agreement/privacy', target: '_blank', rel: 'noopener' }, '隐私政策'),
      '、',
      h('span', { class: 'lc-disclaimer', onClick: showDisclaimer }, '免责声明'),
      '。',
    ));
    wrap.append(card);
    return wrap;
  }

  const tabs = h('div', { class: 'lc-tabs' });
  for (const t of tabDefs) {
    tabs.append(h('button', {
      class: currentTab === t.id ? 'active' : '',
      onClick: () => { currentTab = t.id; refreshForm(); },
    }, t.label));
  }
  card.append(tabs);

  const formBox = h('div');
  card.append(formBox);

  const errorBox = h('div', { class: 'lc-error', style: 'display:none' });
  card.append(errorBox);

  const submitBtn = h('button', { class: 'lc-btn-primary', onClick: onSubmit }, '登录');
  card.append(submitBtn);

  if (hasEnhancer && hasAccountMgr) {
    card.append(h('div', { class: 'lc-options' },
      h('label', { class: 'lc-option' },
        h('input', { type: 'checkbox', id: 'lc-opt-add' }),
        h('span', {}, '添加到账号列表'),
      ),
    ));
  }

  card.append(h('div', { class: 'lc-agreement' },
    '登录即视为同意 ',
    h('a', { href: 'https://www.ccw.site/agreement/user', target: '_blank', rel: 'noopener' }, 'CCW 用户协议'),
    '、',
    h('a', { href: 'https://www.ccw.site/agreement/privacy', target: '_blank', rel: 'noopener' }, 'CCW 隐私政策'),
    '、',
    h('span', { class: 'lc-disclaimer', onClick: showDisclaimer }, 'LiteCCW 免责声明'),
    '。',
  ));

  wrap.append(card);

  function refreshForm() {
    tabs.querySelectorAll('button').forEach((b, i) =>
      b.classList.toggle('active', tabDefs[i].id === currentTab));
    formBox.replaceChildren();
    errorBox.style.display = 'none';

    if (currentTab === 'account') {
      const box = h('div', { class: 'lc-account-list' });
      formBox.append(box);
      box.append(h('p', { style: 'font-size:13px;color:var(--lc-text-secondary)' }, '读取账号中…'));
      Promise.resolve(window.accountManager.listAccounts()).then(list => {
        box.replaceChildren();
        if (!list?.length) {
          box.append(h('p', { style: 'font-size:13px;color:var(--lc-text-secondary)' }, '脚本中暂无保存的账号。'));
          submitBtn.disabled = true;
          return;
        }
        submitBtn.disabled = false;
        for (const acc of list) {
          box.append(h('label', { class: 'lc-account-item' },
            h('input', { type: 'radio', name: 'lc-acc', value: acc.id }),
            h('span', {}, `${acc.name} (${acc.id})`),
          ));
        }
        box.querySelector('input')?.setAttribute('checked', '');
      }).catch(() => {
        box.replaceChildren(h('p', { style: 'font-size:13px;color:var(--lc-danger)' }, '读取账号失败。'));
        submitBtn.disabled = true;
      });
    } else if (currentTab === 'password') {
      formBox.append(
        field('登录账号 (CCW ID)',
          h('input', { id: 'lc-login-key', autocomplete: 'username' })),
        field('密码',
          h('input', { id: 'lc-password', type: 'password', autocomplete: 'current-password' })),
      );
    } else if (currentTab === 'token') {
      formBox.append(
        field('Token', h('input', { id: 'lc-token', placeholder: '粘贴 CCW token', autocomplete: 'off' })),
      );
    } else {
      formBox.append(
        field('手机号', h('input', { id: 'lc-phone', type: 'tel', autocomplete: 'tel' })),
        field('验证码', h('input', { id: 'lc-code', inputmode: 'numeric', autocomplete: 'one-time-code' })),
        h('p', { style: 'font-size:12px;color:var(--lc-text-secondary)' }, '手机验证码登录接口尚未接入。'),
      );
    }
  }

  function field(label, input) {
    return h('div', { class: 'lc-field' }, h('label', {}, label), input);
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = 'block';
  }

  async function onSubmit() {
    errorBox.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = '登录中…';
    const opts = { addToList: !!$('#lc-opt-add')?.checked };
    try {
      let r;
      if (currentTab === 'account') {
        const id = formBox.querySelector('input[name="lc-acc"]:checked')?.value;
        if (!id) return showError('请选择一个账号');
        r = await window.accountManager.loginAs(id);
      } else if (currentTab === 'password') {
        const loginKey = $('#lc-login-key').value.trim();
        const password = $('#lc-password').value;
        if (!loginKey || !password) return showError('请填写账号和密码');
        r = hasEnhancer
          ? await window.liteccwEnhancer.loginWithPassword(loginKey, password, opts)
          : await window.accountManager.loginWithPassword(loginKey, password);
      } else if (currentTab === 'token') {
        const token = $('#lc-token').value.trim();
        if (!token) return showError('请粘贴 Token');
        r = await window.liteccwEnhancer.loginWithToken(token, opts);
      } else {
        const phone = $('#lc-phone').value.trim();
        const code = $('#lc-code').value.trim();
        if (!phone || !code) return showError('请填写手机号和验证码');
        r = await window.liteccwEnhancer.loginWithSms(phone, code, opts);
      }
      if (!r.ok) return showError(r.msg || '登录失败');
      setCurrentOid(r.oid);
      go('/');
    } catch (e) {
      showError(e instanceof AuthError ? e.message : '请求失败：' + e.message);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '登录';
    }
  }

  refreshForm();
  return wrap;
}

function showDisclaimer() {
  const mask = h('div', { class: 'lc-modal-mask' });
  const modal = h('div', { class: 'lc-modal' },
    h('h2', {}, '免责声明'),
    h('p', {}, 'LiteCCW 是第三方开源前端项目，与 CCW（共创世界）官方无隶属关系，不代表官方立场。'),
    h('ul', {},
      h('li', {}, '登录凭证仅用于向 CCW 官方接口发起认证请求，LiteCCW 不额外收集、不存储你的密码。'),
      h('li', {}, '登录桥接由你安装的用户脚本在本地完成，凭证不会上传至 LiteCCW 服务器。'),
      h('li', {}, '“添加到账号列表”的数据保存在用户脚本本地存储中，不会上传至任何服务器。'),
      h('li', {}, '因使用 LiteCCW 产生的任何问题，CCW 官方不承担责任；LiteCCW 不对第三方接口的可用性作保证。'),
      h('li', {}, '项目代码完全开源，你可以在 GitHub 上审阅全部实现。'),
    ),
    h('button', { class: 'lc-btn-primary', onClick: () => closeModal(mask) }, '我已知晓'),
  );
  mask.append(modal);
  mask.addEventListener('click', e => { if (e.target === mask) closeModal(mask); });
  document.body.append(mask);
}