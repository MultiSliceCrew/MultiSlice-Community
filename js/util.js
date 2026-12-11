export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function safeUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value, location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

const ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'BR', 'P', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'CODE', 'PRE', 'A', 'IMG', 'HR', 'SPAN', 'DIV']);

export function sanitizeHTML(html) {
  const doc = new DOMParser().parseFromString(`<div>${html ?? ''}</div>`, 'text/html');
  const clean = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) continue;
      if (child.nodeType !== Node.ELEMENT_NODE || !ALLOWED_TAGS.has(child.tagName)) {
        if (child.nodeType === Node.ELEMENT_NODE && !['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'].includes(child.tagName)) {
          clean(child);
          child.replaceWith(...child.childNodes);
        } else child.remove();
        continue;
      }
      const href = child.getAttribute('href');
      const src = child.getAttribute('src');
      for (const attribute of [...child.attributes]) child.removeAttribute(attribute.name);
      if (child.tagName === 'A') {
        const url = safeUrl(href);
        if (url) {
          child.setAttribute('href', url);
          child.setAttribute('target', '_blank');
          child.setAttribute('rel', 'noopener nofollow');
        }
      }
      if (child.tagName === 'IMG') {
        const url = safeUrl(src);
        if (!url) {
          child.remove();
          continue;
        }
        child.setAttribute('src', url);
        child.setAttribute('loading', 'lazy');
        child.setAttribute('alt', '');
      }
      clean(child);
    }
  };
  const root = doc.body.firstElementChild;
  clean(root);
  return root.innerHTML;
}

export function compactNumber(value) {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value ?? 0);
}

export function fileSize(bytes) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit++;
  }
  return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

export function timeAgo(seconds) {
  if (!seconds) return '';
  const diff = Date.now() / 1000 - seconds;
  const steps = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60]
  ];
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, length] of steps) {
    if (Math.abs(diff) >= length) return format.format(-Math.round(diff / length), unit);
  }
  return 'just now';
}
