import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historyFor,editedParts,changeKind,compare,selection} from '../web/model.mjs';

const {editions}=JSON.parse(readFileSync(new URL('../web/data.json',import.meta.url)));

test('Saved differences include the missing letter, but a path edit also matters',()=>{
  assert.deepEqual(editedParts('http://bank.ca','https://bank.ca'),['http','s','://bank.ca']);
  assert.equal(changeKind('http://a.ca/','https://a.ca/'),'Protocol only');
  assert.equal(changeKind('http://a.ca','https://a.ca/'),'Other edit');
  assert.equal(changeKind('https://a.ca?a=1','https://a.ca?a=2'),'Other edit');
  assert.equal(changeKind('https://a.ca','https://www.a.ca/'),'Hostname changed');
  assert.deepEqual(editedParts('https://a.ca/path','https://a.ca/'),['https://a.ca/','','']);
});

test('2025–26 partitions all edits while the older destination filter keeps all 50',()=>{
  const rows=compare(...['2025-11-19','2026-11-19'].map(date=>editions.find(e=>e.date===date).rows));
  const counts=['Destination changed','Protocol only','Other edit','Hostname changed'].map(k=>selection(rows,k,'').length);
  assert.deepEqual(counts,[50,17,12,21]);
  assert.equal(historyFor(editions,'Bank of Canada').find(e=>e.date==='2026-11-19').kind,'Protocol only');
});

test('unlisted, removed and reappearing names are different events',()=>{
  const listed={rows:{Site:'https://one.ca'}}, absent={rows:{}};
  assert.deepEqual(historyFor([absent,absent,listed,absent,listed],'Site').map(e=>e.kind),
    ['Not listed','Not listed','Added','Removed','Added']);
});
