'use strict';
const JsonKeyDiff = (() => {
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const kind = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  const escape = key => key.replaceAll('~', '~0').replaceAll('/', '~1');

  function parse(text, label = 'Input') {
    if (text.length > 2 * 1024 * 1024) throw Error(label + ': maximum 2 MiB.');
    let value;
    try { value = JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch (e) { throw Error(label + ': invalid JSON. ' + e.message); }
    let nodes = 0;
    function check(item, depth) {
      if (++nodes > 100000 || depth > 60) throw Error(label + ': limit of 100,000 values or 60 levels exceeded.');
      if (typeof item === 'number' && (!Number.isFinite(item) || (Number.isInteger(item) && !Number.isSafeInteger(item)))) {
        throw Error(label + ': number outside safe range. Quote large IDs as strings.');
      }
      if (item && typeof item === 'object') {
        for (const k of Object.keys(item)) check(item[k], depth + 1);
      }
    }
    check(value, 0);
    return value;
  }

  function select(root, pointer, label) {
    let value = root;
    if (pointer !== '') {
      if (!pointer.startsWith('/') || /~(?![01])/.test(pointer)) throw Error('Array path must be a JSON Pointer such as /data/items, or empty for the root.');
      for (const part of pointer.slice(1).split('/')) {
        const k = part.replaceAll('~1','/').replaceAll('~0','~');
        if (value === null || typeof value !== 'object' || !own(value, k) ||
            (Array.isArray(value) && !/^(0|[1-9]\d*)$/.test(k))) {
          throw Error(label + ': array path not found: ' + pointer);
        }
        value = value[k];
      }
    }
    if (!Array.isArray(value)) throw Error(label + ': expected an array here. Set the array path, e.g. /items.');
    if (value.length > 20000) throw Error(label + ': maximum 20,000 records.');
    return value;
  }

  function index(rows, key, label) {
    const map = new Map();
    rows.forEach((row, position) => {
      if (kind(row) !== 'object' || !own(row, key)) {
        throw Error(label + ' [' + position + ']: missing key "' + key + '". Each row must be an object with this field.');
      }
      const id = row[key];
      if (!['string', 'number', 'boolean'].includes(kind(id)) || (typeof id === 'string' && !id.trim())) {
        throw Error(label + ' [' + position + ']: key must be a nonblank string, number or boolean.');
      }
      if (map.has(id)) throw Error(label + ': duplicate key ' + JSON.stringify(id) + ' at indexes ' + map.get(id).position + ' and ' + position + '.');
      map.set(id, {row, position});
    });
    return map;
  }

  function compare(baseline, revision, key = 'id', pointer = '') {
    if (!key.trim()) throw Error('Enter the field to match on, e.g. id.');
    const a = index(select(parse(baseline,'Baseline'), pointer, 'Baseline'), key, 'Baseline');
    const b = index(select(parse(revision,'Revision'), pointer, 'Revision'), key, 'Revision');
    const totals = { changed: 0, added: 0, removed: 0, unchanged: 0 };
    const records = [];
    let pathSize = 0;
    function visit(old, next, path, edits) {
      if (old === next) return;
      const t = kind(old);
      if (path.length > 4096) throw Error('A difference path exceeds 4,096 characters.');
      if (t === kind(next) && (t === 'object' || t === 'array')) {
        for (const name of new Set([...Object.keys(old), ...Object.keys(next)])) {
          visit(own(old, name) ? old[name] : undefined, own(next, name) ? next[name] : undefined, path + '/' + escape(name), edits);
        }
        return;
      }
      pathSize += path.length;
      if (pathSize > 8000000) throw Error('Combined difference paths are too long. Compare a smaller sample.');
      const change = { path, op: old === undefined ? 'add' : next === undefined ? 'remove' : 'replace' };
      if (old !== undefined) change.before = old;
      if (next !== undefined) change.after = next;
      edits.push(change);
    }
    for (const id of new Set([...a.keys(), ...b.keys()])) {
      const left = a.get(id), right = b.get(id);
      const edits = [];
      visit(left?.row, right?.row, '', edits);
      const status = !left ? 'added' : !right ? 'removed' : edits.length ? 'changed' : 'unchanged';
      totals[status]++;
      records.push({id, status, beforeIndex:left?.position ?? null, afterIndex:right?.position ?? null, edits});
    }
    return {pointer, key, totals, records};
  }
  return {compare, parse, select};
})();
if (typeof module !== 'undefined') module.exports = JsonKeyDiff;
