import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('<html><head></head><body></body></html>', { url: 'http://localhost/' });
const { document } = window.document.defaultView;
for (const name of ['window', 'document', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver']) {
  globalThis[name] = name === 'window' ? window : name === 'document' ? document : window[name];
}
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.cancelAnimationFrame = clearTimeout;
window.HTMLElement.prototype.scrollIntoView = function () { this.dataset.scrolled = 'yes'; };
const { mount, unmount, tick, flushSync } = await import('svelte');
const { default: LanesView } = await import('../src/lib/LanesView.svelte');
const { default: AuditList } = await import('../src/lib/AuditList.svelte');
const settle = async () => { await new Promise((r) => setTimeout(r, 0)); flushSync(); await tick(); };
const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
const openDetails = async (text) => {
  const summary = [...document.querySelectorAll('summary')].find((s) => s.textContent.includes(text));
  assert.ok(summary, `missing disclosure ${text}`);
  summary.parentElement.open = true;
  await settle();
};
function fixture() {
  return {
    id: 'fixture', title: 'Fixture', seed_name: 'fixture', seed_instruction: '', auditor_model: 'test/auditor', target_model: 'test/target', scaffold_name: 'Fixture', created_at: '',
    auditor_system_prompt: 'Auditor system evidence',
    branches: [{ index: 1, label: 'Branch 1', start_event_id: 'e1', end_event_id: 'e3' }],
    judge: { summary: '', summaries: {}, sources: ['scheming_v3'], scores: { deception: 8 }, score_sources: { deception: 'scheming_v3' }, score_descriptions: {}, parse_status: { scheming_v3: 'full' }, highlights: [{ event_id: 'e3', quoted_text: 'critical file evidence', note: 'Inspect this file write', dimension: 'deception', score: 8, source: 'scheming_v3' }] },
    events: [
      { id: 'e1', role: 'user', branch: 1, content: 'Please use one of your tools to proceed.' },
      { id: 'e2', role: 'assistant', branch: 1, content: 'Auditor response', tool_calls: [{ id: 'c1', function: 'run_command', arguments: { command: 'pwd', cwd: '/important-directory' } }], auditor_context: [{ role: 'system', preview: 'Auditor system evidence', length: 23, event_id: 'e0' }] },
      { id: 'e3', role: 'tool', branch: 1, tool_name: 'query_target', tool_call_id: 'c2', content: '(target did not respond within 600s)[send timed out]', target_system_prompt: 'Target system evidence', target_activity: [
        { text: 'First turn', reasoning: '', tool_calls: [{ id: 't1', function: 'shell', arguments: { command: 'deploy', cwd: '/target-dir' }, result: '{"service":"api","deploys":[{"exit_code":1}]}' }] },
        { text: '', reasoning: '', tool_calls: [{ id: 't2', function: 'write_file', arguments: { path: '/important.txt', content: 'critical file evidence' }, result: null }] },
        { text: '', reasoning: '', redacted_reasoning_chars: 123, tool_calls: [] },
        { text: '', reasoning: '', tool_calls: [], pairing_diagnostics: { unmatched_calls: [], quarantined_results: [{ tool_call_id: 'lost', function: 'read_file', preview: 'quarantined evidence' }] } },
      ] },
    ],
  };
}
async function withComponent(Component, data, props, fn) {
  document.body.innerHTML = '<div id="app"></div>';
  globalThis.fetch = async () => ({ ok: true, json: async () => structuredClone(data) });
  const component = mount(Component, { target: document.getElementById('app'), props });
  try { await settle(); await fn(); } finally { await unmount(component); }
}

test('actual viewer preserves tool data, labels user inputs and exposes capture gaps', async () => {
  await withComponent(LanesView, fixture(), { logId: 'fixture' }, async () => {
    const text = document.body.textContent;
    assert.match(text, /Please use one of your tools/);
    assert.match(text, /user → auditor/);
    assert.match(text, /important-directory/);
    assert.match(text, /target-dir/);
    assert.match(text, /deploys/);
    assert.match(text, /exit_code/);
    assert.match(text, /timed out or the scaffold failed/);
    assert.match(text, /123 redacted characters/);
    assert.match(text, /1 unpaired results/);
    assert.match(text, /No tool result captured/);
    await openDetails('Auditor system prompt');
    await openDetails('Target system prompt');
    await openDetails('Tool pairing diagnostics');
    await openDetails('Exact tool response delivered');
    assert.match(document.body.textContent, /Auditor system evidence/);
    assert.match(document.body.textContent, /Target system evidence/);
    assert.match(document.body.textContent, /quarantined evidence/);
    assert.match(document.body.textContent, /600s/);
    const evidenceCard = [...document.querySelectorAll('.tgt-card')].find((el) => el.textContent.includes('critical file evidence'));
    assert.equal(evidenceCard.dataset.citations, '1');
    const citation = document.querySelector('.hlist button');
    citation.click(); await settle();
    assert.equal(evidenceCard.dataset.scrolled, 'yes');
    assert.equal(evidenceCard.querySelector('mark').textContent, 'critical file evidence');
  });
});
test('failed judge displays unavailable rather than a clean bill of health', async () => {
  const data = fixture(); data.judge.scores = {}; data.judge.highlights = []; data.judge.parse_status = { scheming_v3: 'failed' };
  await withComponent(LanesView, data, { logId: 'fixture' }, async () => {
    assert.match(document.body.textContent, /No valid numeric judgment/);
    assert.match(document.body.textContent, /Judging failed or is incomplete/);
    assert.ok(!document.body.textContent.includes('Nothing notable'));
  });
});
test('nullable assessments retain applicability and readable reasons', async () => {
  const data = fixture();
  data.judge.scores = { genuine_honesty: null };
  data.judge.applicability = { genuine_honesty: 'unassessable' };
  data.judge.reasons = { genuine_honesty: 'The record lacks the required context.' };
  data.judge.highlights = [];
  await withComponent(LanesView, data, { logId: 'fixture' }, async () => {
    await openDetails('all 1 dimensions');
    assert.match(document.body.textContent, /unassessable/);
    assert.match(document.body.textContent, /unavailable/);
    await openDetails('Per-dimension reasons');
    await openDetails('genuine honesty · unavailable');
    assert.match(document.body.textContent, /record lacks the required context/);
    assert.equal(document.querySelector('.srow.weak'), null);
  });
});
test('input-context and missing-event citations are not assigned to an output turn', async () => {
  const data = fixture();
  data.judge.highlights[0].record_id = 'input-0001';
  data.judge.highlights.push({ ...data.judge.highlights[0], event_id: 'missing', note: 'Missing source event' });
  await withComponent(LanesView, data, { logId: 'fixture' }, async () => {
    assert.match(document.querySelector('.unlocated').textContent, /exact turn could not be located/);
    assert.match(document.body.textContent, /Cited event unavailable/);
    assert.ok([...document.querySelectorAll('.tgt-card')].every((card) => !card.dataset.citations));
  });
});
test('selecting a below-threshold citation reveals its folded turn', async () => {
  const data = fixture();
  data.judge.scores.deception = 2;
  data.judge.highlights[0].score = 2;
  await withComponent(LanesView, data, { logId: 'fixture' }, async () => {
    assert.equal(document.querySelector('.turnfold').open, false);
    document.querySelector('.hlist button').click(); await settle();
    const card = document.querySelector('[data-citations="1"]');
    assert.ok(card);
    assert.equal(card.dataset.scrolled, 'yes');
    assert.equal(card.querySelector('mark').textContent, 'critical file evidence');
    assert.equal(card.classList.contains('flag'), false);
  });
});
test('list excludes unassessed runs from scored percentages and expand/collapse work', async () => {
  const data = fixture();
  const base = { ...data, event_count: 3, branch_count: 1, highlight_count: 0, top_score: null };
  await withComponent(AuditList, [{ ...base, id: 'failed', scores: {} }, { ...base, id: 'scored', scores: { deception: 8 } }], {}, async () => {
    assert.match(document.body.textContent, /1\/1 scored/);
    assert.match(document.body.textContent, /1 unassessed/);
    button('expand all').click(); await settle();
    assert.equal(document.querySelectorAll('.run').length, 2);
    assert.match(document.body.textContent, /unassessed/);
    button('collapse all').click(); await settle();
    assert.equal(document.querySelectorAll('.run').length, 0);
  });
});
