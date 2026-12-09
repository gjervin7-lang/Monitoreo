/*
 * Simulador local del servidor (solo para pruebas de desarrollo).
 * Carga apps-script/Codigo.gs con imitaciones de SpreadsheetApp, DriveApp, etc.
 * y lo expone por HTTP en http://localhost:PUERTO.
 *   TZ=America/Guatemala node herramientas/simulador-servidor.js [puerto] [estado.json]
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), crypto = require('crypto');
const PUERTO = +process.argv[2] || 8787;
const ESTADO = process.argv[3] || '';

const noop = () => chain;
const chain = new Proxy(function () {}, { get: (t, k) => k === 'build' ? () => ({}) : noop, apply: () => chain });

const signed = buf => Array.from(buf, b => (b << 24) >> 24);
const toBuf = v => Buffer.isBuffer(v) ? v : Array.isArray(v) ? Buffer.from(v.map(b => b & 255)) : Buffer.from(String(v), 'utf8');

function Sheet(name) {
  this.name = name; this.data = []; this.maxRows = 1000;
}
Sheet.prototype = {
  getName() { return this.name; },
  getLastRow() { let n = this.data.length; while (n && this.data[n - 1].every(v => v === '' || v == null)) n--; return n; },
  getLastColumn() { return Math.max(0, ...this.data.map(r => r.length)); },
  getMaxRows() { return this.maxRows; },
  insertRowsAfter(r, n) { this.maxRows += n; },
  setFrozenRows() {}, hideColumns() {}, setColumnWidth() {},
  getRange(r, c, nr, nc) {
    if (typeof r === 'string') return chain;
    nr = nr || 1; nc = nc || 1;
    if (r + nr - 1 > this.maxRows) throw new Error('Range outside sheet: ' + this.name + ' ' + (r + nr - 1) + '>' + this.maxRows);
    return new Range(this, r, c, nr, nc);
  },
  deleteRows(r, n) { this.data.splice(r - 1, n); this.maxRows -= n; },
  appendRow(v) { this.getRange(this.getLastRow() + 1, 1, 1, v.length).setValues([v]); }
};
function Range(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
Range.prototype = {
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) { const row = this.sh.data[this.r - 1 + i] || []; const o = []; for (let j = 0; j < this.nc; j++) { const v = row[this.c - 1 + j]; o.push(v == null ? '' : v); } out.push(o); }
    return out;
  },
  getValue() { return this.getValues()[0][0]; },
  setValues(v) {
    if (v.length !== this.nr || v.some(x => x.length !== this.nc)) throw new Error('setValues: dimensiones no coinciden');
    for (let i = 0; i < this.nr; i++) { const row = this.sh.data[this.r - 1 + i] = this.sh.data[this.r - 1 + i] || []; for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = v[i][j]; }
    for (let i = 0; i < this.sh.data.length; i++) if (!this.sh.data[i]) this.sh.data[i] = [];
    return this;
  },
  setValue(v) { return this.setValues([[v]]); },
  setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; }, setDataValidation() { return this; }
};
const SS = { sheets: [], getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }, insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }, getSheets() { return this.sheets; }, deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }, toast() {} };

const files = new Map(); let fid = 0;
function Folder(name) { this.id = 'carpeta' + (++fid); this.name = name; this.sub = []; files.set(this.id, this); }
Folder.prototype = {
  getId() { return this.id; }, isTrashed() { return false; },
  createFolder(n) { const f = new Folder(n); this.sub.push(f); return f; },
  getFoldersByName(n) { const l = this.sub.filter(f => f.name === n); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; },
  createFile(blob) { const f = new File(blob); return f; }
};
function File(blob) { this.id = 'archivo' + (++fid) + crypto.randomBytes(4).toString('hex'); this.blob = blob; files.set(this.id, this); }
File.prototype = { getId() { return this.id; }, getUrl() { return 'https://drive.google.com/file/d/' + this.id + '/view'; }, setSharing() {}, setDescription() {}, setTrashed() { files.delete(this.id); }, getBlob() { return this.blob; } };
function Blob(bytes, mime, name) { this.bytes = toBuf(bytes); this.mime = mime; this.name = name; }
Blob.prototype = { getBytes() { return signed(this.bytes); }, getContentType() { return this.mime; }, getDataAsString() { return this.bytes.toString('utf8'); } };

const props = {}; const cache = new Map();
const g = {
  SpreadsheetApp: { getActiveSpreadsheet: () => SS, getUi: () => chain, newDataValidation: () => chain },
  DriveApp: { createFolder: n => new Folder(n), getFolderById: id => { const f = files.get(id); if (!f) throw new Error('no folder'); return f; }, getFileById: id => { const f = files.get(id); if (!f) throw new Error('no file'); return f; }, Access: {}, Permission: {} },
  Utilities: {
    newBlob: (b, m, n) => new Blob(b, m, n),
    base64Decode: s => signed(Buffer.from(s, 'base64')),
    base64Encode: b => toBuf(b).toString('base64'),
    base64EncodeWebSafe: b => toBuf(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64DecodeWebSafe: s => signed(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
    computeDigest: (alg, v) => signed(crypto.createHash('sha256').update(toBuf(v)).digest()),
    computeHmacSha256Signature: (v, k) => signed(crypto.createHmac('sha256', toBuf(k)).update(toBuf(v)).digest()),
    DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
    getUuid: () => crypto.randomUUID(),
    formatDate: (d, tz, f) => { const p = n => String(n).padStart(2, '0'); return f.replace('yyyy', d.getFullYear()).replace('MM', p(d.getMonth() + 1)).replace('dd', p(d.getDate())).replace('HH', p(d.getHours())).replace('mm', p(d.getMinutes())); }
  },
  Session: { getScriptTimeZone: () => 'America/Guatemala' },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; }, getContent() { return this.s; } }) },
  Logger: { log: console.log }, console
};
vm.createContext(g);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Codigo.gs'), 'utf8'), g, { filename: 'Codigo.gs' });

function guardarEstado() {
  if (!ESTADO) return;
  const arch = [...files.values()].filter(f => f instanceof File).map(f => [f.id, f.blob.bytes.toString('base64'), f.blob.mime, f.blob.name]);
  fs.writeFileSync(ESTADO, JSON.stringify({ hojas: SS.sheets.map(s => [s.name, s.data, s.maxRows]), props, arch }));
}
if (ESTADO && fs.existsSync(ESTADO)) {
  const e = JSON.parse(fs.readFileSync(ESTADO, 'utf8'));
  Object.assign(props, e.props);
  const revive = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) ? vm.runInContext('new Date(' + JSON.stringify(v) + ')', g) : v;
  SS.sheets = e.hojas.map(([n, d, m]) => { const s = new Sheet(n); s.data = d.map(r => (r || []).map(revive)); s.maxRows = m; return s; });
  const c = new Folder('Monitoreo MIP - Fotos'); props.CARPETA = c.id;
  (e.arch || []).forEach(([id, b64, mime, name]) => { const f = new File(new Blob(Buffer.from(b64, 'base64'), mime, name)); files.delete(f.id); f.id = id; files.set(id, f); });
} else {
  g.configurar();
}
module.exports = { g, SS, files, guardarEstado };

if (require.main === module) {
  http.createServer((req, res) => {
    const h = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
    if (req.method === 'OPTIONS') { res.writeHead(204, { ...h, 'Access-Control-Allow-Headers': 'content-type' }); return res.end(); }
    let body = '';
    req.on('data', d => body += d);
    req.on('end', () => {
      if (req.method === 'POST' && req.headers['content-type'] && !/^text\/plain/.test(req.headers['content-type'])) console.warn('AVISO: content-type', req.headers['content-type'], '(provocaría preflight en Apps Script)');
      const out = req.method === 'POST' ? g.doPost({ postData: { contents: body } }) : g.doGet({});
      res.writeHead(200, h); res.end(out.getContent());
      if (req.method === 'POST') guardarEstado();
    });
  }).listen(PUERTO, () => console.log('Simulador en http://localhost:' + PUERTO));
}
