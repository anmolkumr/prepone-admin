import test from 'node:test';
import assert from 'node:assert/strict';
import { addNode, cleanBody, darkFromLight, depthOf, moveNode, nextId, previewPayload, removeNode, shiftNode, toIso, toLocal } from './experience.js';

const tree = [{ id: 'a', type: 'text' }, { id: 'g', type: 'grid', children: [{ id: 'b', type: 'text' }, { id: 'c', type: 'text' }] }];

test('tree edits keep nesting', () => {
  assert.equal(depthOf(tree, 'c'), 2);
  assert.equal(nextId([{ id: 'text-1' }], 'text'), 'text-2');
  assert.deepEqual(shiftNode(tree, 'c', -1)[1].children.map((n) => n.id), ['c', 'b']);
  assert.deepEqual(moveNode(tree, 'g', 'a').map((n) => n.id), ['g', 'a']);
  assert.deepEqual(shiftNode(tree, 'a', -1), tree);
  assert.equal(removeNode(tree, 'b')[1].children.length, 1);
  assert.equal(addNode(tree, 'g', { id: 'd', type: 'text' })[1].children.length, 3);
});

test('empty fields are dropped, half-translated text is kept for the API to reject', () => {
  const body = cleanBody('page', { title: { en: 'Hi', hi: '' }, blocks: [{ id: 'a', type: 'text', props: { title: { en: '', hi: '' }, foreground: '' } }] });
  assert.deepEqual(body, { title: { en: 'Hi', hi: '' }, blocks: [{ id: 'a', type: 'text' }] });
  assert.deepEqual(cleanBody('theme', { light: { primary: '' }, dark: {} }), {});
});

test('preview, colours and times', () => {
  assert.equal(previewPayload('theme', { light: { primary: '#000000' } }).config.theme.light.primary, '#000000');
  assert.equal(darkFromLight({ primary: '#000000' }).primary, '#595959');
  assert.equal(toIso('2027-01-26T00:00'), '2027-01-26T00:00:00+05:30');
  assert.equal(toLocal('2027-01-25T18:30:00Z'), '2027-01-26T00:00');
});

test('survey editing keeps conditions honest and exports readable rows', async () => {
  const { newQuestion, pruneConditions, surveyRows } = await import('./experience.js');
  const q1 = newQuestion([], 'single');
  const q2 = { ...newQuestion([q1], 'text'), showIf: { question: 'q1', equals: ['a1', 'gone'] } };
  assert.deepEqual(pruneConditions([q1, q2])[1].showIf.equals, ['a1']);
  assert.equal(pruneConditions([q2, q1])[0].showIf, undefined);
  const rows = surveyRows({ questions: [{ id: 'q1', type: 'single', text: { en: 'Daily?' }, choices: [{ id: 'a1', label: { en: 'Yes' } }] }], rows: [{ createdAt: 'd', board: 'BSEB', answers: { q1: 'a1' } }] });
  assert.deepEqual(rows[1], ['d', 'BSEB', '', '', 'Yes']);
});
