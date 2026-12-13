import { h, go, showModal } from '../utils.js';
import { parseRichText } from '../rich-text.js';
import { renderCommentSection } from '../components/comments.js'; 

export function renderStudent(params) {
  const wrap = h('div', { class: 'lc-student-wrap' });
  wrap.append(h('div', { class: 'lc-loading' }, '加载中...'));

  fetchProfileData(params.oid, params.number).then(({ profile, detail }) => {
    document.title = `${profile.name} 的主页 - LiteCCW`;
    const { pageNode, updateApprovals, updateFeatured, updateProjects } = buildUISkeleton(profile, detail);
    wrap.replaceChildren(pageNode);

    const realOid = profile.studentOid;
    
    // 并行加载补充数据
    fetch('https://community-web.ccw.site/creation/introduction/detail', {
      method: 'POST', headers: { 'content-type': 'application/json' }, 
      body: JSON.stringify({ studentOid: realOid })
    }).then(r => r.json()).then(res => {
      if (res.body) updateFeatured(res.body);
    }).catch(console.error);

    fetch('https://community-web.ccw.site/creation/page_by_student?page=1&perPage=7&sortType=DESC', {
      method: 'POST', headers: { 'content-type': 'application/json' }, 
      body: JSON.stringify({ perPage: 7, page: 1, studentOids: [realOid] })
    }).then(r => r.json()).then(res => {
      updateProjects(res.body?.data || []);
    }).catch(console.error);

    fetch('https://community-web.ccw.site/approval/list', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ objectId: realOid, objectType: 'STUDENT' })
    }).then(r => r.json()).then(res => {
      updateApprovals(res.body || []);
    }).catch(console.error);

  }).catch(e => {
    wrap.replaceChildren(h('div', { class: 'lc-error' }, e.message || '加载失败'));
  });

  return wrap;
}

async function fetchProfileData(studentOid, studentNumber) {
  const body = studentOid ? { studentOid } : { studentNumber };
  const resProfile = await fetch('https://community-web.ccw.site/students/profile', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  }).then(r => r.json());

  if (!resProfile.body) throw new Error(resProfile.msg || '获取用户信息失败');
  const profile = resProfile.body;

  const resDetail = await fetch('https://community-web.ccw.site/creation/student/detail', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ studentOid: profile.studentOid })
  }).then(r => r.json());

  return { profile, detail: resDetail.body };
}

function buildUISkeleton(p, d) {
  const cover = p.memberArchive?.homepageCover;
  const bio = p.bio || '';
  const showGender = !p.hideGender && p.gender;
  const genderIcons = {
    MALE: 'https://m.ccw.site/user_projects_assets/2a863e3f4c17c4ae02c67e8c7395932a.svg',
    FEMALE: 'https://m.ccw.site/user_projects_assets/2c787141c181142b78c062e256902eb0.svg'
  };

  const score = p.reputationScore?.score ?? 0;
  let repIcon = '';
  if (score >= 90) repIcon = 'https://m.ccw.site/community/images/icon-above.png';
  else if (score >= 40) repIcon = 'https://m.ccw.site/community/images/icon-normal.png';
  else repIcon = 'https://m.ccw.site/community/images/icon-below.png';

  const authRanks = { 'L0': '未进行实名认证', 'L1': '完成了手机号验证', 'L2': '完成了身份证验证' };
  const authText = authRanks[p.identityAuthRank] || '';
  const authIcon = p.identityAuthRank ? `https://m.ccw.site/community/icons/Id_Auth_Rank_${p.identityAuthRank}.png` : null;
  const authPopover = p.identityAuthRank ? `https://m.ccw.site/community/icons/Id_Auth_Rank_${p.identityAuthRank}_popover.png` : null;
  const lastActive = p.lastLoginAt ? formatRelativeTime(p.lastLoginAt) : '未知';

  const headerBadgesContainer = h('div', { class: 'lc-profile-badges' });

  // --- Tab 状态与节点 ---
  let currentTab = 'home';
  const tabContents = h('div', { class: 'lc-profile-tab-content' });
  
  const tabList = [
    { id: 'home', label: '主页' },
    { id: 'dynamic', label: '动态' },
    { id: 'fav', label: '收藏' },
    { id: 'planet', label: '星球' },
    { id: 'article', label: '文章' },
    { id: 'all', label: '全部作品' }
  ];

  const tabsNav = h('div', { class: 'lc-profile-tabs-nav' });
  
  // 主页内容容器
  const leftCol = h('div', { class: 'lc-profile-col-left' },
    h('div', { class: 'lc-widget lc-fade-up', style: 'animation-delay: 0.1s' },
      h('div', { class: 'lc-widget-header' },
        h('h2', { class: 'lc-widget-title', style: 'border:none; padding:0;' }, '最新作品')
      ),
      h('div', { class: 'lc-latest-projects-placeholder lc-loading', style: 'padding: 40px 0;' }, '加载作品中...')
    ),
    h('div', { class: 'lc-widget lc-fade-up', style: 'animation-delay: 0.2s' },
      h('div', { class: 'lc-widget-header', style: 'margin-bottom: 16px;' },
        h('h2', { class: 'lc-widget-title', style: 'border:none; padding:0;' }, '留言板')
      ),
      renderCommentSection({ 
        subjectOid: p.studentOid, 
        subjectAuthorOid: p.studentOid,
        outline: p.name
      })
    )
  );

  const rightCol = h('div', { class: 'lc-profile-col-right' }, ...renderRightPanel(p));

  function renderTab() {
    tabsNav.replaceChildren(...tabList.map(t => 
      h('div', { 
        class: `lc-tab-item ${currentTab === t.id ? 'active' : ''}`,
        onClick: () => {
          if (currentTab === t.id) return;
          currentTab = t.id;
          renderTab();
        }
      }, t.label)
    ));

    if (currentTab === 'home') {
      tabContents.replaceChildren(
        h('div', { class: 'lc-profile-body' }, leftCol, rightCol)
      );
    } else if (currentTab === 'all') {
      tabContents.replaceChildren(
        h('div', { class: 'lc-widget', style: 'width:100%;' }, renderProjectGridWithPagination(p.studentOid))
      );
    } else {
      tabContents.replaceChildren(
        h('div', { class: 'lc-placeholder', style: 'margin-top:20px;' }, `${tabList.find(t => t.id === currentTab).label} API 尚未接入`)
      );
    }
  }

  const headerSection = h('div', { class: 'lc-profile-header lc-fade-up' },
    h('div', { class: 'lc-profile-cover', style: cover ? `background-image: url(${cover})` : '' }),
    h('div', { class: 'lc-profile-info' },
      h('div', { class: 'lc-profile-info-top' },
        h('div', { class: 'lc-profile-avatar-wrap' },
          h('img', { src: p.avatar, class: 'lc-profile-avatar', alt: p.name })
        ),
        h('div', { class: 'lc-profile-meta' },
          h('div', { class: 'lc-profile-name-row' },
            h('h1', { class: 'lc-profile-name' }, p.name),
            showGender ? h('img', { src: genderIcons[p.gender], class: 'lc-gender-icon' }) : null,
            authIcon ? h('div', { class: 'lc-auth-rank-wrap' },
              h('img', { src: authIcon, class: 'lc-auth-rank-icon' }),
              h('div', { class: 'lc-auth-popover' },
                h('img', { src: authPopover }),
                h('span', {}, authText)
              )
            ) : null,
            h('img', { src: repIcon, class: 'lc-reputation-icon', title: `信誉分：${score}` })
          ),
          bio ? h('div', { class: 'lc-profile-bio' }, bio) : null,
          headerBadgesContainer
        ),
        h('div', { class: 'lc-profile-right' },
          h('div', { class: 'lc-profile-join' },
            h('span', {}, `已加入共创世界：${p.studentCreatedDays} 天`),
            h('span', { class: 'lc-info-divider' }),
            h('span', {}, `最近活跃：${lastActive}`)
          )
        )
      ),
      h('div', { class: 'lc-profile-info-bottom' },
        tabsNav,
        h('div', { class: 'lc-profile-stats' },
          h('div', { class: 'lc-stat-item' }, h('div', { class: 'lc-stat-val' }, String(d?.followingCount ?? '-')), h('div', { class: 'lc-stat-label' }, '关注')),
          h('div', { class: 'lc-stat-item' }, h('div', { class: 'lc-stat-val' }, String(d?.followerCount ?? '-')), h('div', { class: 'lc-stat-label' }, '粉丝')),
          h('div', { class: 'lc-stat-item' }, h('div', { class: 'lc-stat-val' }, String(d?.likeCount ?? '-')), h('div', { class: 'lc-stat-label' }, '获赞')),
          h('div', { class: 'lc-stat-item' }, h('div', { class: 'lc-stat-val' }, String(d?.viewCount ?? '-')), h('div', { class: 'lc-stat-label' }, '浏览')),
          h('div', { class: 'lc-stat-item' }, h('div', { class: 'lc-stat-val' }, String(score)), h('div', { class: 'lc-stat-label' }, '信誉分')),
        )
      )
    )
  );

  const pageNode = h('div', { class: 'lc-profile-page' },
    h('div', { class: 'lc-profile-main' }, headerSection, tabContents)
  );

  renderTab();

  // 暴露给外部的更新函数
  const updateApprovals = (approvals) => {
    if (approvals.length > 0) {
      headerBadgesContainer.replaceChildren(...renderBadges(approvals)); // 修复：加上展开运算符
    }
  };

  const updateFeatured = (featured) => {
    const featuredNode = h('div', { class: 'lc-featured-section lc-fade-up' },
      h('h3', { class: 'lc-widget-title', style: 'border:none; padding:0;' }, '代表作'),
      renderProjectGrid([featured])
    );
    leftCol.prepend(featuredNode);
  };

  const updateProjects = (projects) => {
    const gridNode = h('div', { class: 'lc-project-grid' }, ...projects.slice(0, 4).map((proj, i) => renderProjectCard(proj, i)));
    leftCol.querySelector('.lc-latest-projects-placeholder')?.replaceWith(gridNode);
  };

  return { pageNode, updateApprovals, updateFeatured, updateProjects };
}

// 渲染徽章
function renderBadges(approvals) {
  const adornedBadges = approvals.filter(a => a.adorned);
  const unadornedBadges = approvals.filter(a => !a.adorned);
  
  const renderBadgeGroup = (list) => list.map((a, i) => {
    const tagInfo = a.approvalTag || {};
    return h('div', {
      class: `lc-badge-wrap lc-fade-up ${a.adorned ? '' : 'unadorned'}`,
      style: `animation-delay: ${i * 0.05}s`
    },
      h('img', { src: a.approvalIconLink, class: 'lc-badge-img', alt: a.approvalTagName }),
      h('div', { class: 'lc-badge-popover' },
        h('div', { class: 'lc-badge-popover-head' },
          tagInfo.mediumImage ? h('img', { src: tagInfo.mediumImage, class: 'lc-badge-popover-icon' }) : null,
          h('div', { class: 'lc-badge-popover-info' },
            h('h4', {}, tagInfo.name || a.approvalTagName),
            h('p', { html: tagInfo.description }),
          )
        ),
        tagInfo.prerequisite ? h('div', { class: 'lc-badge-popover-req' }, tagInfo.prerequisite) : null
      )
    );
  });

  // 返回节点数组
  return [
    adornedBadges.length > 0 ? h('div', { class: 'lc-badge-group' }, renderBadgeGroup(adornedBadges)) : null,
    (adornedBadges.length > 0 && unadornedBadges.length > 0) ? h('div', { class: 'lc-badge-divider' }) : null,
    unadornedBadges.length > 0 ? h('div', { class: 'lc-badge-group' }, renderBadgeGroup(unadornedBadges)) : null
  ].filter(Boolean);
}

// 作品卡片（加入延迟动画）
function renderProjectCard(proj, index) {
  const cover = proj.featuredCoverLink || proj.creationRelease?.coverLink;
  return h('a', { 
    href: `/detail/${proj.oid}`, 
    class: 'lc-project-card lc-fade-up',
    style: `animation-delay: ${0.1 + index * 0.05}s`,
    onClick: e => { e.preventDefault(); }
  },
    h('img', { src: cover, class: 'lc-project-cover', alt: proj.title }),
    h('div', { class: 'lc-project-info' },
      h('div', { class: 'lc-project-title', title: proj.title }, proj.title),
      h('div', { class: 'lc-project-stats' },
        h('span', { class: 'lc-project-stat' }, h('img', { src: 'https://m.ccw.site/user_projects_assets/25432a91ed06ced8e3ee3950086bc65f.svg' }), String(proj.viewCount || 0)),
        h('span', { class: 'lc-project-stat' }, h('img', { src: 'https://m.ccw.site/user_projects_assets/5af3e5539986ec53cd67303bca5be4ef.svg' }), String(proj.likeCount || 0)),
        h('span', { class: 'lc-project-stat' }, h('img', { src: 'https://m.ccw.site/user_projects_assets/68f383a37c5d0c0e4f1256baa94a7f01.svg' }), String(proj.commentCount || 0))
      )
    )
  );
}

function renderProjectGrid(projects) {
  return h('div', { class: 'lc-project-grid' }, ...projects.map((proj, i) => renderProjectCard(proj, i)));
}

// 全部作品分页组件
function renderProjectGridWithPagination(studentOid) {
  const container = h('div', { class: 'lc-all-projects' });
  const perPage = 20;

  async function loadPage(page) {
    container.replaceChildren(h('div', { class: 'lc-loading' }, '加载中...'));
    try {
      const res = await fetch(`https://community-web.ccw.site/creation/page_by_student?page=${page}&perPage=${perPage}&sortType=DESC`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, 
        body: JSON.stringify({ perPage, page, studentOids: [studentOid] })
      }).then(r => r.json());
      
      const data = res.body?.data || [];
      const totalPages = res.body?.totalPages || 1;

      if (!data.length) return container.replaceChildren(h('div', { class: 'lc-placeholder' }, '暂无作品'));

      const grid = renderProjectGrid(data);
      
      // --- 构建分页按钮 ---
      const paginationBtns = [];
      
      // 1. 上一页
      paginationBtns.push(
        h('button', { class: 'lc-btn-page', disabled: page === 1, onClick: () => loadPage(page - 1) }, '上一页')
      );

      // 2. 页码（带省略号逻辑）
      const pages = [];
      if (totalPages <= 7) {
        // 页数少，全显示
        for (let i = 1; i <= totalPages; i++) pages.push(i);
      } else {
        // 页数多，计算显示的页码范围
        pages.push(1);
        if (page > 3) pages.push('...');
        
        let start = Math.max(2, page - 1);
        let end = Math.min(totalPages - 1, page + 1);
        
        // 如果当前页靠近开头，多显示几个
        if (page <= 3) end = 4;
        // 如果当前页靠近结尾，多显示几个
        if (page >= totalPages - 2) start = totalPages - 3;
        
        for (let i = start; i <= end; i++) pages.push(i);
        
        if (page < totalPages - 2) pages.push('...');
        pages.push(totalPages);
      }

      pages.forEach(p => {
        if (p === '...') {
          paginationBtns.push(h('span', { class: 'lc-page-ellipsis' }, '...'));
        } else {
          paginationBtns.push(
            h('button', { 
              class: `lc-btn-page ${p === page ? 'active' : ''}`, 
              onClick: () => { if (p !== page) loadPage(p); } 
            }, String(p))
          );
        }
      });

      // 3. 下一页
      paginationBtns.push(
        h('button', { class: 'lc-btn-page', disabled: page === totalPages, onClick: () => loadPage(page + 1) }, '下一页')
      );

      const pagination = h('div', { class: 'lc-pagination' }, ...paginationBtns);
      container.replaceChildren(grid, pagination);

    } catch (e) {
      container.replaceChildren(h('div', { class: 'lc-error' }, '加载失败：' + e.message));
    }
  }

  loadPage(1);
  return container;
}

function renderRightPanel(p) {
  const infoItems = [
    { label: '共创世界 ID', value: p.studentNumber },
    { label: '生日', value: p.birthday ? formatDate(p.birthday) : null },
    { label: '兴趣', value: p.extraInfo?.hobbies },
  ].filter(item => item.value);

  const rightChildren = [
    h('div', { class: 'lc-widget' },
      h('h2', { class: 'lc-widget-title' }, '个人档案'),
      h('div', { class: 'lc-info-list' },
        ...infoItems.map(item => 
          h('div', { class: 'lc-info-item' },
            h('span', { class: 'lc-info-label' }, item.label),
            h('span', { class: 'lc-info-value' }, item.value)
          )
        )
      )
    )
  ];

  if (p.extraInfo?.selfIntroduction) {
    const introEl = h('div', { class: 'lc-intro-content', html: parseRichText(p.extraInfo.selfIntroduction) });
    bindExternalLinkWarning(introEl);
    rightChildren.push(
      h('div', { class: 'lc-widget' },
        h('h2', { class: 'lc-widget-title' }, '自我介绍'),
        introEl
      )
    );
  }

  return rightChildren;
}

function formatRelativeTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const dDate = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const nowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = Math.round((nowDate - dDate) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  if (diffDays < 7) return `${diffDays} 天前`;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDate(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function bindExternalLinkWarning(containerEl) {
  containerEl.addEventListener('click', (e) => {
    const a = e.target.closest('a.lc-link-external');
    if (a) {
      e.preventDefault();
      const url = a.getAttribute('href');
      showModal({
        title: '即将离开 LiteCCW',
        content: h('div', {}, 
          h('p', { style: 'margin-bottom:12px;' }, '您即将访问外部链接：'),
          h('p', { style: 'word-break:break-all; color:var(--lc-primary); background:var(--lc-bg); padding:10px; border-radius:6px;' }, url),
          h('p', { style: 'margin-top:12px; font-size:12px;' }, '请确认该链接安全可靠。')
        ),
        confirmText: '继续访问', cancelText: '取消',
        onConfirm: () => window.open(url, '_blank', 'noopener,noreferrer')
      });
    }
  });
}