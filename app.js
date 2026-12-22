'use strict';
const $ = id => document.getElementById(id);
const pageSize = 50;
let report, filter = 'all', page = 0;
const requests = {A:0, B:0};

function el(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}
function invalidate(error = '') {
  report = null;
  $('results').hidden = true;
  $('export').disabled = true;
  $('error').hidden = !error;
  $('error').textContent = error;
  for (const side of ['A','B']) {
    const value = $(side.toLowerCase()).value;
    $('size' + side).textContent = value ? (new Blob([value]).size / 1024).toFixed(1) + ' KiB' : '';
  }
}
function run() {
  invalidate();
  try {
    report = JsonKeyDiff.compare($('a').value, $('b').value, $('key').value, $('pointer').value);
    filter = 'all';
    page = 0;
    $('search').value = '';
    $('results').hidden = false;
    $('export').disabled = false;
    $('matched').textContent = (report.totals.changed + report.totals.unchanged).toLocaleString() + ' IDs matched';
    render();
  } catch (error) { invalidate(error.message); }
}
function render() {
  const totals = report.totals;
  $('filters').replaceChildren();
  for (const [status, count] of Object.entries({all:totals.added + totals.changed + totals.removed, ...totals})) {
    const button = el('button', status === 'all' ? 'All changes' : status[0].toUpperCase() + status.slice(1), status);
    button.append(el('strong', count.toLocaleString()));
    button.setAttribute('aria-pressed', filter === status);
    button.onclick = () => { filter = status; page = 0; render(); };
    $('filters').append(button);
  }
  const term = $('search').value.toLowerCase();
  const body = $('changes');
  body.replaceChildren();
  let count = 0;
  const start = page * pageSize;
  for (const record of report.records) {
    if (filter === 'all' ? record.status === 'unchanged' : record.status !== filter) continue;
    const id = JSON.stringify(record.id);
    const idMatch = !term || id.toLowerCase().includes(term);
    for (const edit of record.edits.length ? record.edits : [{path:''}]) {
      if (!idMatch && ![edit.path,JSON.stringify(edit.before),JSON.stringify(edit.after)]
        .some(value => value?.toLowerCase().includes(term))) continue;
      count++;
      if (count <= start || count > start + pageSize) continue;
      const row = el('div',undefined,'change ' + record.status);
      const badge = el('div',undefined,'identity');
      badge.title = 'Baseline: ' + (record.beforeIndex ?? '—') + ' · Revision: ' + (record.afterIndex ?? '—');
      badge.append(el('small',record.status),id);
      row.append(badge,el('div',edit.path || '(record)','path'));
      for (const side of ['before','after']) {
        const value = edit[side];
        row.append(value === undefined ? el('div','—','empty') :
          el('div',JSON.stringify(value),side === 'before' ? 'old' : 'new'));
      }
      body.append(row);
    }
  }
  if (!count) body.append(el('div',filter === 'all' && !term ? 'No record differences.' : 'No results match this filter.','message'));
  $('range').textContent = (count ? start + 1 : 0) + '–' + Math.min(start + pageSize,count) + ' of ' + count + ' result lines';
  $('prev').disabled = page === 0;
  $('next').disabled = start + pageSize >= count;
}
function reset(a, b, pointer) {
  requests.A++; requests.B++;
  $('a').value = a; $('b').value = b;
  $('pointer').value = pointer; $('key').value = 'id';
  invalidate();
}
function demo() {
  const format = rows => '{ "items": [\n  ' + rows.map(r => JSON.stringify(r)).join(',\n  ') + '\n]}';
  const rows = [
    {id:'api', config:{port:8080,replicas:2}},
    {id:'worker',queue:'tasks',enabled:true},
    {id:'cache',config:{ttl:120}},
    {id:'legacy',enabled:false},
    {id:'alerts',enabled:true}
  ];
  reset(format(rows),format([
    rows[2],{id:'api', config:{port:8080,replicas:4}},
    {id:'worker',queue:'priority',enabled:true},
    rows[4],{id:'metrics',enabled:true}
  ]),'/items');
  run();
}
for (const side of ['A','B']) {
  const area = $(side.toLowerCase()), editor = $('side' + side), input = $('file' + side);
  async function open(file) {
    if (!file) return;
    const current = ++requests[side];
    invalidate();
    try {
      if (file.size > 2 * 1024 * 1024) throw Error('File exceeds 2 MiB.');
      const value = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if (current !== requests[side]) return;
      area.value = value;
      invalidate();
    } catch (e) { if (current === requests[side]) invalidate(side + ': ' + e.message); }
  }
  area.oninput = () => { requests[side]++; invalidate(); };
  $('open' + side).onclick = () => input.click();
  input.onchange = () => { open(input.files[0]); input.value = ''; };
  editor.ondragover = event => { event.preventDefault(); editor.classList.add('drag'); };
  editor.ondragleave = () => editor.classList.remove('drag');
  editor.ondrop = event => { event.preventDefault(); editor.classList.remove('drag'); open(event.dataTransfer.files[0]); };
}
$('controls').onsubmit = event => { event.preventDefault(); run(); };
$('pointer').oninput = $('key').oninput = () => invalidate();
$('search').oninput = () => { page = 0; render(); };
$('prev').onclick = () => { page--; render(); };
$('next').onclick = () => { page++; render(); };
$('demo').onclick = demo;
$('clear').onclick = () => { reset('','',''); $('a').focus(); };
$('export').onclick = () => {
  if (!report) return;
  const file = new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
  const a = el('a');
  a.download = 'json-key-diff.json';
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
demo();
