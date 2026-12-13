import { h, go, showModal } from '../utils.js';
import { getCurrentOid, getUserInfo, authedFetch } from '../api.js';

const SVG_REPLY = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M19 8.15344C19 6.41184 17.5882 5 15.8466 5H6.15344C4.41184 5 3 6.41184 3 8.15344V13.8466C3 15.5882 4.41184 17 6.15344 17H6.6V19L10.6 17H15.8466C17.5882 17 19 15.5882 19 13.8466V8.15344Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path><path d="M7 11V12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path><path d="M11 11V12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path><path d="M15 11V12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const SVG_LIKE = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7.35208 9.08695L10.4608 3C10.7874 3 11.1108 3.06298 11.4125 3.18534C11.7142 3.3077 11.9884 3.48704 12.2193 3.71313C12.4502 3.93922 12.6334 4.20763 12.7584 4.50303C12.8834 4.79843 12.9477 5.11504 12.9477 5.43478V7.26086H17.7565C17.9328 7.26086 18.1071 7.29757 18.2678 7.36856C18.4286 7.43954 18.572 7.54317 18.6887 7.67258C18.8054 7.80199 18.8926 7.95421 18.9447 8.11915C18.9967 8.28409 19.0123 8.45797 18.9904 8.62925L18.0578 15.9336C18.0202 16.228 17.874 16.4989 17.6468 16.6952C17.4196 16.8916 17.127 17 16.8239 17H7.35208M3.62174 9.08594H7.35216V16.999H3.62174C3.45684 16.999 3.2987 16.9348 3.1821 16.8207C3.0655 16.7065 3 16.5517 3 16.3903V9.69463C3 9.5332 3.0655 9.37837 3.1821 9.26422C3.2987 9.15007 3.45684 9.08594 3.62174 9.08594Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const SVG_MORE = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="18.5" r="1.5" fill="currentColor"></circle><circle cx="12" cy="12" r="1.5" fill="currentColor"></circle><circle cx="12" cy="5.5" r="1.5" fill="currentColor"></circle></svg>`;

// --- 用户卡片 (封装) ---
export function createUserCardWrapper(userInfo, customAvatarClass = 'lc-avatar-sm') {
  const wrapper = h('span', { class: 'lc-user-card-wrapper', style: 'display:inline-flex;position:relative' });
  const avatar = h('img', { src: userInfo.avatar, class: customAvatarClass, style: 'cursor:pointer', onClick: (e) => { e.stopPropagation(); go(`/student/${userInfo.oid}`); } });
  const name = h('span', { class: 'lc-username-sm', style: 'cursor:pointer', onClick: (e) => { e.stopPropagation(); go(`/student/${userInfo.oid}`); } }, userInfo.name);
  
  let hoverTimer = null;
  let hideTimer = null;
  let cardNode = null;

  const hideCard = () => { if (cardNode) cardNode.style.display = 'none'; };

  wrapper.addEventListener('mouseenter', () => {
    clearTimeout(hideTimer);
    clearTimeout(hoverTimer);
    if (cardNode) { cardNode.style.display = 'block'; return; }
    hoverTimer = setTimeout(async () => {
      cardNode = h('div', { class: 'lc-user-card-popover', style: 'display: block;' }, h('div', { style: 'padding:20px;text-align:center;color:var(--lc-text-secondary);' }, '加载中...'));
      cardNode.addEventListener('mouseenter', () => clearTimeout(hideTimer));
      cardNode.addEventListener('mouseleave', () => hideTimer = setTimeout(hideCard, 200));
      wrapper.appendChild(cardNode);
      try {
        const res = await fetch('https://community-web.ccw.site/user-card/detail', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ oid: userInfo.oid }) }).then(r => r.json());
        if (res.body?.user && cardNode) cardNode.replaceChildren(...buildUserCardContent(res.body).childNodes);
        else if (cardNode) { cardNode.remove(); cardNode = null; }
      } catch (e) { if (cardNode) { cardNode.remove(); cardNode = null; } }
    }, 200); 
  });

  wrapper.addEventListener('mouseleave', () => {
    clearTimeout(hoverTimer);
    if (cardNode) hideTimer = setTimeout(hideCard, 200);
  });

  wrapper.append(avatar);
  if (userInfo.name) wrapper.append(name);
  return wrapper;
}

const emojiMap = {}; // 结构: { "(MOO酱日常_404)": "https://..." }
let emojiLoaded = false;

async function initEmoji() {
  if (emojiLoaded) return;
  try {
    const [catRes, allRes] = await Promise.all([
      fetch('https://community-web.ccw.site/emoji/category/list', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(r => r.json()),
      fetch('https://community-web.ccw.site/emoji/all', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(r => r.json())
    ]);

    const categories = catRes.body || [];
    const allEmojis = allRes.body || [];

    const idToName = {};
    categories.forEach(c => { idToName[c.id] = c.name; });

    allEmojis.forEach(e => {
      const catName = idToName[e.category];
      if (!catName) return;
      // 直接拼接为完整的键，例如 "(MOO酱日常_404)"
      const key = `(${catName}_${e.name})`;
      emojiMap[key] = e.imageUrl;
    });

    emojiLoaded = true;
    // console.log('[LiteCCW] 表情包数据加载完成', emojiMap);
  } catch (e) {
    console.error('[LiteCCW] 表情包加载失败', e);
  }
}
initEmoji();

function buildUserCardContent(data) {
  const u = data.user;
  const creationCover = data.creation?.creationRelease?.coverLink || 'https://m.ccw.site/community/images/creation-default.png';
  const tags = (u.approvalTags || []).filter(t => t.adorned).slice(0, 3);

  return h('div', { class: 'lc-user-card-popover' },
    h('div', { class: 'lc-uc-cover', style: `background-image: url(${creationCover})` }),
    h('div', { class: 'lc-uc-main' },
      h('img', { src: u.avatar, class: 'lc-uc-avatar', onClick: () => go(`/student/${u.oid}`) }),
      h('div', { class: 'lc-uc-info' },
        h('div', { class: 'lc-uc-name' },
          h('span', { onClick: () => go(`/student/${u.oid}`) }, u.name),
          u.identityAuthRank === 'L2' ? h('img', { src: 'https://m.ccw.site/community/icons/Id_Auth_Rank_L2.png', class: 'lc-uc-auth' }) : null,
          h('img', { src: 'https://m.ccw.site/community/images/icon-above.png', class: 'lc-uc-auth', title: `信誉分：${u.reputationScore?.score || 0}` })
        ),
        h('div', { class: 'lc-uc-bio' }, u.bio || '这个人很懒~'),
        h('div', { class: 'lc-uc-tags' }, ...tags.map(t => h('img', { src: t.approvalIconLink, class: 'lc-uc-tag', title: t.approvalTagName })))
      )
    ),
    h('div', { class: 'lc-uc-stats' },
      h('div', {}, h('strong', {}, String(u.statistics.followingCount)), h('span', {}, '关注')),
      h('div', {}, h('strong', {}, String(u.statistics.followerCount)), h('span', {}, '粉丝')),
      h('div', {}, h('strong', {}, String(u.statistics.likeCount)), h('span', {}, '获赞'))
    )
  );
}

// ==================== 评论内容解析 ====================
export function parseCommentContent(content) {
  if (!content) return '';
  
  let safeText = content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 1. Markdown 图片
  safeText = safeText.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, (match, alt, url) => {
    return `<img src="${url}" alt="${alt}" class="lc-comment-img" loading="lazy" />`;
  });

  // 2. 表情包
  safeText = safeText.replace(/\([^)]+_[^)]+\)/g, (match) => {
    if (emojiLoaded && emojiMap[match]) {
      return `<img src="${emojiMap[match]}" class="lc-comment-emoji" title="${match}" />`;
    }
    return match;
  });

  // 3. 链接卡片占位符
  const cardRegex = /(https?:\/\/www\.ccw\.site\/(?:student|detail)\/([a-zA-Z0-9]+))/;
  safeText = safeText.replace(cardRegex, (match, fullUrl, oid) => {
    const isStudent = fullUrl.includes('/student/');
    return `<span class="lc-card-placeholder" data-type="${isStudent ? 'student' : 'detail'}" data-oid="${oid}" data-url="${fullUrl}"></span>`;
  });

  return safeText.replace(/\n/g, '<br>');
}

function showFullImage(src) {
  const mask = h('div', { class: 'lc-image-mask', onClick: () => mask.remove() },
    h('img', { src, class: 'lc-full-image' })
  );
  document.body.append(mask);
}

// 新增：评论内的小徽章组件
function renderCommentBadge(t) {
  return h('div', { class: 'lc-badge-wrap' },
    h('img', { src: t.approvalIconLink, class: 'lc-comment-tag', alt: t.approvalTagName }),
    h('div', { class: 'lc-badge-popover' },
      h('div', { class: 'lc-badge-popover-head' },
        t.approvalTag?.mediumImage ? h('img', { src: t.approvalTag.mediumImage, class: 'lc-badge-popover-icon' }) : null,
        h('div', { class: 'lc-badge-popover-info' },
          h('h4', {}, t.approvalTag?.name || t.approvalTagName),
          h('p', { html: t.approvalTag?.description }),
        )
      ),
      t.approvalTag?.prerequisite ? h('div', { class: 'lc-badge-popover-req' }, t.approvalTag.prerequisite) : null
    )
  );
}

// ==================== 评论列表组件 ====================

export function renderCommentSection({ subjectOid, subjectType = 'PROFILE', subjectAuthorOid, outline = '创作者' }) {
  const container = h('div', { class: 'lc-comment-section' });
  const listContainer = h('div', { class: 'lc-comment-list' });
  
  const textarea = h('textarea', { class: 'lc-comment-textarea', placeholder: '友善的留言 Welcome', maxlength: '2000' });
  const charCount = h('span', { class: 'lc-char-count' }, '0 / 2000');
  
  textarea.addEventListener('input', () => {
    const len = textarea.value.length;
    charCount.textContent = `${len} / 2000`;
    charCount.style.color = len >= 2000 ? 'var(--lc-danger)' : 'var(--lc-text-secondary)';
  });

  const sendBtn = h('button', { class: 'lc-btn-primary', style: 'width:auto; padding: 6px 16px; font-size:13px;', onClick: async () => {
    const content = textarea.value.trim();
    if (!content) return;
    if (!getCurrentOid()) return showModal({ title: '提示', content: '请先登录', confirmText: '去登录', cancelText: '取消', onConfirm: () => go('/login') });
    
    sendBtn.disabled = true;
    sendBtn.textContent = '发送中...';
    try {
      const { name, avatar } = getUserInfo();
      const res = await authedFetch('https://community-web.ccw.site/comment/create', JSON.stringify({
        content,
        topic: { outline, subjectType, subjectOid },
        sectionType: 'COMMENT',
        commenter: { avatar, accountOid: getCurrentOid(), accountType: 'STUDENT' }
      }));
      if (res.body) {
        textarea.value = '';
        charCount.textContent = '0 / 2000';
        onReloadAll(); // 刷新整个列表
      } else {
        showModal({ title: '发送失败', content: res.msg || '未知错误', confirmText: '好的', cancelText: null });
      }
    } catch (e) {
      showModal({ title: '发送失败', content: e.message, confirmText: '好的', cancelText: null });
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = '发表评论';
    }
  }}, '发表评论');

  const inputBox = h('div', { class: 'lc-comment-input-box' }, textarea, 
    h('div', { class: 'lc-comment-input-actions', style: 'justify-content: space-between; align-items: center;' }, 
      charCount, sendBtn
    )
  );
  
  const loadTrigger = h('div', { class: 'lc-load-more-trigger' }, '加载中...');
  listContainer.append(loadTrigger);
  container.append(inputBox, listContainer);

  let currentPage = 1;
  let hasMore = true;
  let isFetching = false;
  let hasRenderedPinnedTitle = false;
  let hasRenderedNormalTitle = false;
  let hasRenderedFoldedTitle = false;

  // 核心修复：定义一个彻底清空重绘的方法
  const onReloadAll = () => {
    currentPage = 1;
    hasMore = true;
    isFetching = false;
    hasRenderedPinnedTitle = false;
    hasRenderedNormalTitle = false;
    hasRenderedFoldedTitle = false;
    listContainer.replaceChildren(loadTrigger);
    loadMoreComments();
  };

  async function loadMoreComments() {
    if (isFetching || !hasMore) return;
    isFetching = true;
    loadTrigger.textContent = '加载中...';
    loadTrigger.style.display = 'block';

    try {
      const res = await authedFetch(`https://community-web.ccw.site/comment/page_by_topic?offset=0&page=${currentPage}&perPage=20&sortField=createdAt&sortType=DESC`, JSON.stringify({ subjectOid, subjectType, sectionType: 'COMMENT' }));
      const comments = res.body?.data || [];
      const totalPages = res.body?.totalPages || 1;

      if (!document.body.contains(listContainer)) return;

      if (comments.length === 0) {
        hasMore = false;
        loadTrigger.style.display = 'none';
        if (currentPage === 1) listContainer.appendChild(h('div', { class: 'lc-placeholder' }, '还没有评论，快来抢沙发吧~'));
        return;
      }

      const pinned = [], folded = [], normal = [];
      comments.forEach(c => {
        if (c.weight > 0) pinned.push(c);
        else if (c.weight === -1) folded.push(c);
        else normal.push(c);
      });

      const insertNode = (node) => listContainer.appendChild(node);
      const applyAnimDelay = (node) => { if (node.classList.contains('lc-comment-item')) node.style.animationDelay = '0s'; return node; };

      if (pinned.length > 0) {
        if (!hasRenderedPinnedTitle) { insertNode(h('div', { class: 'lc-comment-section-title' }, '置顶评论')); hasRenderedPinnedTitle = true; }
        pinned.forEach(c => insertNode(applyAnimDelay(renderCommentItem(c, subjectAuthorOid, subjectOid, outline, onReloadAll))));
      }
      if (normal.length > 0) {
        if (!hasRenderedNormalTitle) { insertNode(h('div', { class: 'lc-comment-section-title' }, '全部评论')); hasRenderedNormalTitle = true; }
        normal.forEach(c => insertNode(applyAnimDelay(renderCommentItem(c, subjectAuthorOid, subjectOid, outline, onReloadAll))));
      }
      if (folded.length > 0) {
        if (!hasRenderedFoldedTitle) { insertNode(h('div', { class: 'lc-comment-fold-title' }, '以下是折叠的内容')); hasRenderedFoldedTitle = true; }
        folded.forEach(c => insertNode(applyAnimDelay(renderCommentItem(c, subjectAuthorOid, subjectOid, outline, onReloadAll))));
      }

      if (loadTrigger) listContainer.appendChild(loadTrigger);

      if (currentPage >= totalPages) {
        hasMore = false;
        loadTrigger.style.display = 'none';
      } else {
        currentPage++;
        loadTrigger.style.display = 'block';
      }
    } catch (e) {
      if (loadTrigger) loadTrigger.textContent = '加载失败，点击重试';
    } finally {
      isFetching = false;
    }
  }

  const onScroll = () => {
    if (!hasMore || isFetching) return;
    const scrollBottom = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
    if (scrollBottom < 300) loadMoreComments();
  };
  window.addEventListener('scroll', onScroll);
  
  const cleanupObserver = new MutationObserver(() => {
    if (!document.body.contains(container)) { window.removeEventListener('scroll', onScroll); cleanupObserver.disconnect(); }
  });
  cleanupObserver.observe(document.body, { childList: true, subtree: true });

  loadMoreComments();
  return container;
}

function renderCommentItem(c, subjectAuthorOid, subjectOid, outline, onReloadAll) {
  const currentOid = getCurrentOid();
  const isCommentAuthor = currentOid === c.commenter.accountOid;
  const isBoardOwner = currentOid === subjectAuthorOid; 
  
  const canDelete = isCommentAuthor || isBoardOwner;
  const canPin = isBoardOwner;
  const canFold = isBoardOwner;
  const isFolded = c.weight === -1;
  const isPinned = c.weight > 0;

  const itemNode = h('div', { class: `lc-comment-item lc-fade-up ${isFolded ? 'lc-comment-hidden' : ''}`, id: `comment-${c.id}` });
  itemNode.addEventListener('animationend', () => { itemNode.classList.remove('lc-fade-up'); itemNode.style.animationDelay = ''; }, { once: true });

  const repliesBox = h('div', { class: 'lc-comment-replies' });
  const avatarWrapper = createUserCardWrapper({ oid: c.commenter.accountOid, name: '', avatar: c.commenter.avatar }, 'lc-avatar-lg');

  // 楼中楼展开
  if (c.replyCount > 0) {
    const expandBtn = h('span', { class: 'lc-comment-expand' }, `点击查看 ${c.replyCount} 条回复`);
    expandBtn.onclick = () => { expandBtn.remove(); renderRepliesWithPagination(c, repliesBox, subjectAuthorOid, subjectOid, outline, onReloadAll); };
    repliesBox.append(expandBtn);
  }

  // API 操作后统一调用 onReloadAll 刷新
  const apiAction = async (url, payload) => {
    if (!getCurrentOid()) return showModal({ title: '提示', content: '请先登录', confirmText: '去登录', cancelText: '取消', onConfirm: () => go('/login') });
    try {
      const res = await authedFetch(url, JSON.stringify(payload));
      if (res.body === true) onReloadAll();
      else showModal({ title: '操作失败', content: res.msg || '未知错误', confirmText: '好', cancelText: null });
    } catch (e) { showModal({ title: '失败', content: e.message, confirmText: '好', cancelText: null }); }
  };

  const menuItems = [];
  
  if (canPin) {
    menuItems.push(h('div', { 
      class: 'lc-comment-menu-item', 
      onClick: () => apiAction(isPinned ? 'https://community-web.ccw.site/study-community/comment/reset_weight' : 'https://community-web.ccw.site/study-community/comment/top', { id: c.id }) 
    }, isPinned ? '取消置顶' : '置顶'));
  }
  
  if (canFold) {
    // 取消折叠也是用 reset_weight 接口
    menuItems.push(h('div', { 
      class: 'lc-comment-menu-item', 
      onClick: () => apiAction(isFolded ? 'https://community-web.ccw.site/study-community/comment/reset_weight' : 'https://community-web.ccw.site/study-community/comment/fold', { id: c.id }) 
    }, isFolded ? '取消折叠' : '折叠'));
  }
  
  if (canDelete) {
    menuItems.push(h('div', { class: 'lc-comment-menu-item danger', onClick: () => showModal({ 
      title: '确认删除', content: '确定要删除这条评论吗？', confirmText: '删除', cancelText: '取消', 
      onConfirm: () => apiAction('https://community-web.ccw.site/study-community/comment/delete', { id: c.id }) 
    }) }, '删除'));
  }
  
  // if (!isCommentAuthor) {
  //   menuItems.push(h('div', { class: 'lc-comment-menu-item', onClick: () => showModal({
  //     title: '举报评论', content: '请选择或填写举报理由：',
  //     confirmText: '提交', cancelText: '取消',
  //     onConfirm: () => apiAction('https://community-web.ccw.site/report_log/create', {
  //       reason: "测试", reportedSubjectOid: String(c.id), evidence: [], reportedSubjectType: "COMMENT", description: "", version: "1.0"
  //     })
  //   }) }, '举报'));
  // }

  // 点赞按钮动态高亮 class
  const likeBtn = h('div', { class: `lc-action-btn ${c.liked ? 'active' : ''}`, onClick: async () => {
    const url = c.liked ? 'https://community-web.ccw.site/comment/like_record/delete' : 'https://community-web.ccw.site/comment/like_record/create';
    apiAction(url, { commentId: c.id });
  }}, h('span', { html: SVG_LIKE }), c.likeCount > 0 ? String(c.likeCount) : null);

  const actionBar = h('div', { class: 'lc-comment-actions-right' },
    h('div', { class: 'lc-action-btn', onClick: () => showReplyBox(itemNode, c, subjectOid, outline, onReloadAll) }, h('span', { html: SVG_REPLY })),
    likeBtn,
    menuItems.length > 0 ? h('div', { class: 'lc-comment-more-wrap' },
      h('div', { class: 'lc-action-btn' }, h('span', { html: SVG_MORE })),
      h('div', { class: 'lc-comment-menu' }, ...menuItems)
    ) : null
  );

  const bodyNode = h('div', { class: 'lc-comment-body', html: parseCommentContent(c.content) });
  
  let replyToNode = null;
  if (c.receiver && c.receiverId !== c.parentId) {
    replyToNode = h('div', { class: 'lc-comment-reply-to' },
      '回复 ', h('span', { class: 'lc-comment-reply-name', onClick: () => go(`/student/${c.receiver.accountOid}`) }, `@${c.receiver.name}`),
      ' : ', h('a', { class: 'lc-comment-reply-id', href: `#comment-${c.replyToId}`, onClick: (e) => {
        e.preventDefault();
        const target = document.getElementById(`comment-${c.replyToId}`);
        if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); target.classList.add('lc-comment-highlight'); setTimeout(() => target.classList.remove('lc-comment-highlight'), 2000); }
        else showModal({ title: '提示', content: '被回复的评论可能已被折叠、删除，或不在当前已加载的列表内。', confirmText: '我知道了', cancelText: null });
      }}, `#${c.replyToId}`)
    );
  }

  itemNode.append(
    h('div', { class: 'lc-comment-avatar-wrap' }, avatarWrapper),
    h('div', { class: 'lc-comment-content' },
      h('div', { class: 'lc-comment-header' },
        h('div', { class: 'lc-comment-title-left' },
          h('span', { class: 'lc-comment-name', onClick: () => go(`/student/${c.commenter.accountOid}`) }, c.commenter.name),
          ...(c.commenter.approvalTagRelations || []).filter(t => t.adorned).slice(0, 3).map(t => renderCommentBadge(t)),
          h('span', { class: 'lc-comment-id' }, `#${c.id}`)
        )
      ),
      replyToNode,
      bodyNode,
      h('div', { class: 'lc-comment-footer-row' }, h('span', { class: 'lc-comment-time' }, formatTime(c.createdAt)), actionBar),
      repliesBox
    )
  );

  return itemNode;
}

function showReplyBox(parentNode, c, subjectOid, outline, onReloadAll) {
  if (!getCurrentOid()) return showModal({ title: '提示', content: '请先登录', confirmText: '去登录', cancelText: '取消', onConfirm: () => go('/login') });
  if (parentNode.querySelector('.lc-inline-reply-box')) return;

  const textarea = h('textarea', { class: 'lc-comment-textarea', style: 'min-height:40px; height:40px;', placeholder: `回复 @${c.commenter.name}...`, maxlength: '2000' });
  const submitBtn = h('button', { class: 'lc-btn-primary', style: 'width:auto; padding: 4px 12px; font-size:12px;', onClick: async () => {
    const content = textarea.value.trim();
    if (!content) return;
    submitBtn.disabled = true;
    try {
      const { name, avatar } = getUserInfo();
      const payload = {
        content, topic: { outline, subjectType: 'PROFILE', subjectOid },
        sectionType: 'COMMENT',
        commenter: { avatar, accountOid: getCurrentOid(), accountType: 'STUDENT' },
        replyToId: c.id,
        parentId: c.parentId || c.id,
        receiverId: c.commenter.id
      };
      const res = await authedFetch('https://community-web.ccw.site/comment/create', JSON.stringify(payload));
      if (res.body) {
        onReloadAll(); // 刷新整页数据
      } else {
        showModal({ title: '发送失败', content: res.msg || '未知错误', confirmText: '好的', cancelText: null });
        submitBtn.disabled = false;
      }
    } catch (e) { submitBtn.disabled = false; }
  }}, '发送');

  // 插入回复框
  const replyBox = h('div', { class: 'lc-inline-reply-box' }, textarea, 
    h('div', { class: 'lc-inline-reply-actions' }, submitBtn)
  );
  
  const footer = parentNode.querySelector('.lc-comment-footer-row');
  if (footer) {
    footer.parentNode.insertBefore(replyBox, footer.nextSibling);
  }
}

async function renderRepliesWithPagination(c, container, subjectAuthorOid, onReload) {
  container.replaceChildren(h('div', { class: 'lc-loading-more' }, '加载回复中...'));
  
  let currentPage = 1;
  const perPage = 10;
  
  async function fetchPage(page) {
    try {
      const res = await authedFetch(`https://community-web.ccw.site/comment/page?offset=0&page=${page}&perPage=${perPage}`, JSON.stringify({
        topicId: c.topicId,
        parentId: c.id,
        statuses: ["PUBLISHED", "FOLDED"]
      }));
      
      const subs = res.body?.data || [];
      const totalPages = res.body?.totalPages || 1;
      
      const nodes = subs.map(sub => {
        const node = renderCommentItem(sub, subjectAuthorOid, onReload);
        node.classList.remove('lc-fade-up');
        return node;
      });
      
      if (totalPages > 1) {
        nodes.push(renderPagination(page, totalPages, fetchPage));
      }
      
      if (document.body.contains(container)) {
        // 这里用 container 而不是 repliesBox
        container.replaceChildren(...nodes);
      }
    } catch (e) {
      if (document.body.contains(container)) {
        container.replaceChildren(h('div', { class: 'lc-placeholder' }, '加载失败'));
      }
    }
  }
  
  fetchPage(1);
}

// 公用的极简分页器 (与全部作品类似)
function renderPagination(current, total, onPageChange) {
  return h('div', { class: 'lc-pagination', style: 'margin-top:12px; padding-top:12px;' },
    h('button', { class: 'lc-btn-page', disabled: current <= 1, onClick: () => onPageChange(current - 1) }, '上一页'),
    h('span', { style: 'font-size:12px;color:var(--lc-text-secondary)' }, `第 ${current} / ${total} 页`),
    h('button', { class: 'lc-btn-page', disabled: current >= total, onClick: () => onPageChange(current + 1) }, '下一页')
  );
}

function formatTime(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}