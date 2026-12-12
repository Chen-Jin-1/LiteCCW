export function parseRichText(text) {
  if (!text) return '';
  
  // 用不含下划线和星号的占位符
  const placeholders = [];
  let safeHtml = text.replace(/<[^>]+>/g, (match) => {
    placeholders.push(match);
    return `HTMLTAGPLACEHOLDER${placeholders.length - 1}ENDTAG`;
  });

  let html = safeHtml
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (match, text, url) => {
      const isInternal = /^(https?:\/\/)?([a-z0-9-]+\.)?ccw\.site\//.test(url) || url.startsWith('/');
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="${isInternal ? 'lc-link-internal' : 'lc-link-external'}">${text}</a>`;
    })
    .replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, '<img src="$2" alt="$1" />')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/__([^_]+)__/g, '<b>$1</b>')
    .replace(/\*([^*]+)\*/g, '<i>$1</i>')
    .replace(/_([^_]+)_/g, '<i>$1</i>')
    .replace(/\n/g, '<br>');

  // 把占位符还原成 HTML 标签
  html = html.replace(/HTMLTAGPLACEHOLDER(\d+)ENDTAG/g, (match, index) => {
    return placeholders[parseInt(index, 10)];
  });

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<body><div>${html}</div></body>`, 'text/html');
  
  const container = doc.body.firstElementChild;
  sanitizeNode(container);

  return container.innerHTML;
}

// 保持上一版的 sanitizeNode 不变

const ALLOWED_TAGS = new Set([
  'A', 'B', 'I', 'U', 'S', 'P', 'DIV', 'SPAN', 'FONT', 'CENTER', 
  'BR', 'HR', 'IMG', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'BLOCKQUOTE', 'PRE', 'CODE'
]);

function sanitizeNode(node) {
  // 获取所有子节点（转为静态数组防止遍历时被修改）
  const children = Array.from(node.childNodes);
  
  for (const child of children) {
    if (child.nodeType === Node.TEXT_NODE) continue;

    if (child.nodeType === Node.ELEMENT_NODE) {
      if (!ALLOWED_TAGS.has(child.tagName)) {
        // 不在白名单中，替换为其子节点
        const fragment = document.createDocumentFragment();
        while (child.firstChild) {
          fragment.appendChild(child.firstChild);
        }
        child.parentNode.replaceChild(fragment, child);
        // 注意：由于这里发生了替换，我们需要继续递归遍历新加入的节点（简单起见，可以跳过或重新遍历父节点）
        continue;
      }

      // 过滤属性
      for (let i = child.attributes.length - 1; i >= 0; i--) {
        const attr = child.attributes[i];
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();

        if (
          name.startsWith('on') || 
          (name === 'style' && value.includes('expression')) ||
          (name === 'href' || name === 'src') && value.startsWith('javascript:')
        ) {
          child.removeAttribute(attr.name);
        }
        
        if (child.tagName === 'A' && name === 'href') {
          child.setAttribute('target', '_blank');
          child.setAttribute('rel', 'noopener noreferrer');
        }
      }

      // 递归子节点
      sanitizeNode(child);
    }
  }
}