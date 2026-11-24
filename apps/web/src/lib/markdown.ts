import 'server-only';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/** Render CMS markdown to sanitized HTML (XSS-safe: scripts, handlers and unknown tags are stripped). */
export function renderMarkdown(md?: string | null): string {
  if (!md) return '';
  const html = marked.parse(md, { async: false, gfm: true, breaks: false }) as string;
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'h1', 'h2', 'h3', 'h4', 'figure', 'figcaption'],
    allowedAttributes: { a: ['href', 'title', 'rel', 'target'], img: ['src', 'alt', 'title', 'width', 'height', 'loading'], '*': ['id'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    transformTags: {
      // The page template owns the single <h1>; demote any H1 written in CMS content
      h1: 'h2',
      a: (tag, attribs) => {
        const external = /^https?:\/\//.test(attribs.href ?? '') && !(attribs.href ?? '').includes(process.env.NEXT_PUBLIC_SITE_URL ?? '###');
        return { tagName: 'a', attribs: { ...attribs, ...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {}) } };
      },
      img: (tag, attribs) => ({ tagName: 'img', attribs: { ...attribs, loading: 'lazy' } }),
    },
  });
}

export const plainText = (md?: string | null, max = 160) =>
  (md ?? '')
    .replace(/[#>*_`\[\]()!-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
