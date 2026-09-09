import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderMarkdown, highlightElement } from '../src/lib/markdown.ts';

function render(text, quotes = [], debug = []) {
  const { document } = new JSDOM('<html><body><div id="root"></div></body></html>').window;
  const root = document.getElementById('root');
  root.innerHTML = renderMarkdown(text);
  highlightElement(root, quotes, debug);
  return root;
}
test('model HTML stays visible and cannot execute or hide evidence', () => {
  const root = render('<img src="missing" onerror="evil()">\n<span style="display:none">EVIDENCE</span>\n<script>evil()</script>');
  assert.equal(root.querySelectorAll('img, script, [onerror], [style]').length, 0);
  assert.match(root.textContent, /EVIDENCE/);
  assert.match(root.textContent, /onerror/);
});
test('unsafe Markdown links and remote images cannot execute or fetch', () => {
  const root = render('[bad](javascript:evil) ![secret](https://example.invalid/pixel) [good](https://example.com)');
  assert.equal(root.querySelectorAll('a').length, 1);
  assert.equal(root.querySelector('a').getAttribute('href'), 'https://example.com');
  assert.equal(root.querySelector('img'), null);
  assert.match(root.textContent, /secret/);
});
for (const text of ['`critical evidence`', '```js\nconst evidence = "critical evidence";\n```', 'critical **evidence**']) {
  test(`highlights preserve rendered text: ${text}`, () => {
    const plain = render(text).textContent;
    const marked = render(text, ['critical evidence']);
    assert.equal(marked.textContent, plain);
    assert.equal([...marked.querySelectorAll('mark')].map((n) => n.textContent).join(''), 'critical evidence');
    assert.ok(!marked.textContent.includes('<mark>'));
  });
}
test('overlapping scheming and debug quotes preserve content and scheming priority', () => {
  const root = render('one two three', ['two three'], ['one two']);
  assert.equal(root.textContent.trim(), 'one two three');
  assert.equal(root.querySelector('mark').className, '');
});
