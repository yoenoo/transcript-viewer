import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js/lib/common';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const safeHref = (href: string) => /^(https?:|mailto:)/i.test(href) || /^#[^\s]*$/.test(href);
const md = new Marked({ breaks: true, gfm: true }, markedHighlight({
  langPrefix: 'hljs language-',
  highlight(code, lang) {
    try { return lang && hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang, ignoreIllegals: true }).value : hljs.highlightAuto(code).value; }
    catch { return escape(code); }
  },
}));
md.use({ renderer: {
  // Transcript HTML is evidence, never executable page markup.
  html({ text }) { return `<span class="literal-html">${escape(text)}</span>`; },
  link({ href, title, tokens }) {
    const label = this.parser.parseInline(tokens);
    return safeHref(href) ? `<a href="${escape(href)}" rel="noopener noreferrer"${title ? ` title="${escape(title)}"` : ''}>${label}</a>` : `${label} (${escape(href)})`;
  },
  // Avoid fetching model-supplied remote images merely by opening a transcript.
  image({ href, text }) { return `<span>[image: ${escape(text)} — ${escape(href)}]</span>`; },
} });
export const renderMarkdown = (text: string): string => md.parse(text || '') as string;

/** Highlight rendered text nodes, including syntax-highlighted code, without changing its text.
 * Ranges may cross emphasis/span boundaries. Only generated DOM nodes are inserted.
 */
export function highlightElement(root: HTMLElement, quotes: string[], debugQuotes: string[] = []): void {
  const doc = root.ownerDocument;
  const nodes: { node: Text; start: number; end: number }[] = [];
  const walker = doc.createTreeWalker(root, 4 /* SHOW_TEXT */);
  let joined = '';
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const start = joined.length;
    joined += node.data;
    nodes.push({ node, start, end: joined.length });
  }
  const ranges: { start: number; end: number; debug: boolean }[] = [];
  for (const [list, debug] of [[quotes, false], [debugQuotes, true]] as const) {
    for (const quote of list) {
      if (!quote) continue;
      // Also accept the visible form of a quote containing Markdown emphasis.
      const holder = doc.createElement('div');
      holder.innerHTML = renderMarkdown(quote);
      const forms = new Set([quote, (holder.textContent || '').trim()]);
      for (const q of forms) {
        if (!q) continue;
        let offset = 0, at: number;
        while ((at = joined.indexOf(q, offset)) !== -1) {
          ranges.push({ start: at, end: at + q.length, debug });
          offset = at + q.length;
        }
      }
    }
  }
  ranges.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: typeof ranges = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.start <= last.end) { last.end = Math.max(last.end, range.end); last.debug &&= range.debug; }
    else merged.push({ ...range });
  }
  for (const { node, start, end } of nodes) {
    const hits = merged.filter((range) => range.start < end && range.end > start);
    if (!hits.length) continue;
    const fragment = doc.createDocumentFragment();
    let cursor = 0;
    for (const hit of hits) {
      const from = Math.max(0, hit.start - start), to = Math.min(end, hit.end) - start;
      fragment.append(doc.createTextNode(node.data.slice(cursor, from)));
      const mark = doc.createElement('mark');
      if (hit.debug) mark.className = 'hl-debug';
      mark.textContent = node.data.slice(from, to);
      fragment.append(mark);
      cursor = to;
    }
    fragment.append(doc.createTextNode(node.data.slice(cursor)));
    node.replaceWith(fragment);
  }
}
