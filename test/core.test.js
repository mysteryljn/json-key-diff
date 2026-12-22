const test = require('node:test');
const assert = require('node:assert/strict');
const {compare, parse, select} = require('../core.js');
const diff = (a,b,...options) => compare(JSON.stringify(a),JSON.stringify(b),...options);

test('ignores record reordering and object key order, preserves original indexes', () => {
  const {records,totals} = diff([{id:1,a:2},{id:2}], [{id:2},{a:2,id:1}]);
  assert.equal(totals.unchanged, 2);
  assert.equal(records[0].afterIndex, 1);
});
test('distinguishes numeric, boolean and string IDs', () => {
  const result = diff([{id:1},{id:false}], [{id:'1'},{id:false}]);
  assert.deepEqual(result.totals, {changed:0,added:1,removed:1,unchanged:1});
});
test('detects nested typed changes and null vs absent', () => {
  const r = diff([{id:0,n:{x:0,y:null}}],[{id:0,n:{x:'0',z:null}}]);
  assert.deepEqual(r.records[0].edits, [
    {path:'/n/x',op:'replace',before:0,after:'0'},
    {path:'/n/y',op:'remove',before:null}, {path:'/n/z',op:'add',after:null}
  ]);
});
test('scopes to a nested array, escapes pointer names and ignores envelope metadata', () => {
  const a = {time:1, 'a/b':[{ '~rows':[{code:4, '/~':1}]}]};
  const b = {time:2, 'a/b':[{ '~rows':[{code:4, '/~':2}]}]};
  const r = diff(a,b,'code','/a~1b/0/~0rows');
  assert.deepEqual(r.records[0].edits,[{path:'/~1~0',op:'replace',before:1,after:2}]);
});
test('compares nested arrays by position, preserving additions', () => {
  const r = diff([{id:1,x:[1,2]}],[{id:1,x:[2,1,0]}]);
  assert.deepEqual(r.records[0].edits.map(e=>e.path),['/x/0','/x/1','/x/2']);
});
test('rejects missing, duplicate and unusable identities', () => {
  for (const row of [[],null,4,{}, {id:' '},{id:null},{id:[]},{id:{}}]) assert.throws(()=>diff([row],[]),/key/);
  assert.throws(()=>diff([],[{id:4},{id:0},{id:4}]),/Revision.*indexes 0 and 2/);
  assert.throws(()=>diff([],[],' '),/field/);
});
test('rejects invalid and inherited paths and invalid array indexes', () => {
  for (const p of ['x','/~2','/0','/constructor']) assert.throws(()=>select({},p,'A'));
  for (const p of ['/00','/length']) assert.throws(()=>select([[]],p,'B'));
  assert.throws(()=>diff({},[]),/expected an array/);
});
test('keeps literal prototype-related property names as ordinary data', () => {
  const r = compare('[{"__proto__":"first","constructor":1}]','[{"__proto__":"first"}]','__proto__');
  assert.deepEqual(r.records[0].edits,[{op:'remove',path:'/constructor',before:1}]);
});
test('adds and removes whole records, not fabricated null fields', () => {
  const r = diff([{id:'old',x:null}],[{id:'new'}]);
  assert.deepEqual(r.records[0].edits,[{path:'',op:'remove',before:{id:'old',x:null}}]);
  assert.deepEqual(r.records[1].edits,[{path:'',op:'add',after:{id:'new'}}]);
});
test('reports input side for syntax errors, accepts BOM, rejects unsafe integer literals', () => {
  assert.throws(()=>compare('[]','[1,]'), /Revision: invalid JSON/);
  assert.deepEqual(parse('\uFEFF[true]'),[true]);
  assert.throws(()=>parse('[9007199254740993]'),/safe range/);
  assert.throws(()=>parse('[1e400]'),/safe range/);
});
test('bounds nesting, record count and oversized inputs', () => {
  assert.throws(()=>parse('['.repeat(62)+']'.repeat(62)),/levels/);
  assert.throws(()=>select(Array(20001),'','A'),/20,000/);
  assert.throws(()=>parse(' '.repeat(2097153)),/MiB/);
});
