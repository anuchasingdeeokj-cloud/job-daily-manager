/**
 * Ohkajhu Job Daily Manager — ฐานข้อมูลกลาง (Google Apps Script + Google Sheets)
 *
 * วิธีติดตั้ง: ดู backend/SETUP.md
 *  1) วางไฟล์นี้ใน Extensions > Apps Script ของ Google Sheet
 *  2) รันฟังก์ชัน setup() หนึ่งครั้ง → ได้ "รหัสเชื่อมต่อ" ใน Execution log
 *  3) Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone)
 *
 * ชีตที่สร้าง:
 *  _store            ข้อมูลดิบที่แอปใช้ซิงก์ (ห้ามแก้ด้วยมือ)
 *  รายงานประจำวัน      1 แถวต่อ 1 รายงาน (วัน + สาขา) — อ่าน/ทำ Pivot ได้
 *  ของเสีย            1 แถวต่อ 1 รายการของเสีย
 *  ค่าใช้จ่าย AI        1 แถวต่อ 1 รายการ
 */
var STORE = '_store';
var STORE_HEAD = ['k', 'type', 'id', 'date', 'branch', 'updatedAt', 'updatedBy', 'deleted', 'rev', 'json'];
var VIEW_REPORT = 'รายงานประจำวัน', VIEW_WASTE = 'ของเสีย', VIEW_AI = 'ค่าใช้จ่าย AI';
var MAX_CELL = 49000;

/** รันครั้งแรกครั้งเดียว: สร้างชีต + สร้างรหัสเชื่อมต่อ */
function setup() {
  var ss = SpreadsheetApp.getActive();
  ensureStore_(ss);
  var p = PropertiesService.getScriptProperties();
  var key = p.getProperty('API_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    p.setProperty('API_KEY', key);
  }
  Logger.log('รหัสเชื่อมต่อ (API key) สำหรับใส่ในแอป: ' + key);
  return key;
}

/** ต้องการเปลี่ยนรหัส (เช่น รหัสหลุด): รันฟังก์ชันนี้ แล้วแจ้งรหัสใหม่ให้ทุกสาขา */
function resetKey() {
  PropertiesService.getScriptProperties().deleteProperty('API_KEY');
  return setup();
}

function doGet() {
  return json_({ ok: true, app: 'okj-job-daily-manager', msg: 'ฐานข้อมูลกลางพร้อมใช้งาน — เชื่อมต่อผ่านแอปเท่านั้น' });
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var key = PropertiesService.getScriptProperties().getProperty('API_KEY');
    if (!key) return json_({ ok: false, error: 'ฐานข้อมูลยังไม่พร้อม: ยังไม่ได้รัน setup() ใน Apps Script' });
    if (req.key !== key) return json_({ ok: false, error: 'รหัสเชื่อมต่อไม่ถูกต้อง' });
    if (req.action === 'ping') {
      var ss = SpreadsheetApp.getActive();
      return json_({ ok: true, now: Date.now(), sheet: ss.getName(), records: Math.max(0, ensureStore_(ss).getLastRow() - 1) });
    }
    if (req.action === 'sync') return json_(sync_(req));
    return json_({ ok: false, error: 'ไม่รู้จักคำสั่ง: ' + req.action });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

/** รับการเปลี่ยนแปลงจากแอป (push) แล้วส่งข้อมูลที่ใหม่กว่า since กลับไป (pull) ในครั้งเดียว */
function sync_(req) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = SpreadsheetApp.getActive();
    var sh = ensureStore_(ss);
    var n = sh.getLastRow();
    var W = STORE_HEAD.length;
    var rows = n > 1 ? sh.getRange(2, 1, n - 1, W).getValues() : [];
    var idx = {}, maxRev = 0, i;
    for (i = 0; i < rows.length; i++) {
      idx[String(rows[i][0])] = i;
      maxRev = Math.max(maxRev, Number(rows[i][8]) || 0);
    }
    var rev = Math.max(Date.now(), maxRev + 1);
    var results = [], changed = {}, appended = [], views = [];

    (req.changes || []).forEach(function (c) {
      if (!c || !c.k || !c.type) return;
      var at = idx[c.k];
      var cur = at != null ? (at < rows.length ? rows[at] : appended[at - rows.length]) : null;
      if (cur && Number(cur[5]) > Number(c.updatedAt)) {
        results.push({ k: c.k, status: 'stale', record: rowToRec_(cur) });
        return;
      }
      var js = c.deleted ? '' : JSON.stringify(c.data == null ? null : c.data);
      if (js.length > MAX_CELL) { results.push({ k: c.k, status: 'error', error: 'ข้อมูลใหญ่เกินไป' }); return; }
      rev++;
      var row = [c.k, c.type, String(c.id || ''), String(c.date || ''), String(c.branch || ''), Number(c.updatedAt) || Date.now(),
                 String(c.updatedBy || ''), c.deleted ? true : false, rev, js];
      if (at != null) {
        if (at < rows.length) { rows[at] = row; changed[at] = true; } else { appended[at - rows.length] = row; }
      } else {
        idx[c.k] = rows.length + appended.length;
        appended.push(row);
      }
      results.push({ k: c.k, status: 'ok', rev: rev });
      views.push(c);
    });

    // เขียนแถวที่แก้ (ทีละช่วงต่อเนื่อง) และแถวใหม่
    var ch = Object.keys(changed).map(Number).sort(function (a, b) { return a - b; });
    for (i = 0; i < ch.length;) {
      var s = ch[i], e2 = s;
      while (i + 1 < ch.length && ch[i + 1] === e2 + 1) { i++; e2++; }
      sh.getRange(s + 2, 1, e2 - s + 1, W).setValues(rows.slice(s, e2 + 1).map(txtRow_));
      i++;
    }
    if (appended.length) sh.getRange(n + 1, 1, appended.length, W).setValues(appended.map(txtRow_));
    if (views.length) writeViews_(ss, views);

    // pull
    var since = Number(req.since) || 0, fromDate = String(req.fromDate || '');
    var all = rows.concat(appended), out = [], newSince = since;
    all.forEach(function (r) {
      var rv = Number(r[8]) || 0;
      newSince = Math.max(newSince, rv);
      if (rv <= since) return;
      var t = String(r[1]);
      if ((t === 'report' || t === 'audit') && fromDate && String(r[3]) && String(r[3]) < fromDate) return;
      out.push(rowToRec_(r));
    });
    return { ok: true, results: results, records: out, since: newSince, now: Date.now() };
  } finally {
    lock.releaseLock();
  }
}

function rowToRec_(r) {
  var del = r[7] === true || String(r[7]).toUpperCase() === 'TRUE';
  return { k: String(r[0]), type: String(r[1]), id: String(r[2]), date: String(r[3]), branch: String(r[4]),
           updatedAt: Number(r[5]), updatedBy: String(r[6]), deleted: del, rev: Number(r[8]),
           data: del || !r[9] ? null : JSON.parse(r[9]) };
}

/* ---------- ชีตอ่านง่ายสำหรับผู้บริหาร ---------- */
function writeViews_(ss, changes) {
  KEYS_ = {};
  var rep = null, wst = null, ai = null;
  changes.forEach(function (c) {
    if (c.type === 'report') {
      rep = rep || viewSheet_(ss, VIEW_REPORT, c.view && c.view.head);
      wst = wst || viewSheet_(ss, VIEW_WASTE, c.view && c.view.wasteHead);
      if (c.deleted || !c.view) { removeKey_(rep, c.k); removeKey_(wst, c.k); return; }
      upsert_(rep, c.k, c.view.row);
      removeKey_(wst, c.k);
      if (c.view.wasteRows && c.view.wasteRows.length) {
        appendRows_(wst, c.k, c.view.wasteRows.map(function (r) { return [c.k].concat(txtCells_(r)); }));
      }
    } else if (c.type === 'ai') {
      ai = ai || viewSheet_(ss, VIEW_AI, c.view && c.view.head);
      if (c.deleted || !c.view) { removeKey_(ai, c.k); return; }
      upsert_(ai, c.k, c.view.row);
    }
  });
}
function viewSheet_(ss, name, head) {
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.setFrozenRows(1); }
  if (head && head.length) sh.getRange(1, 1, 1, head.length + 1).setValues([['key'].concat(head)]);
  return sh;
}
// แคชคอลัมน์ key ต่อชีต (อ่านครั้งเดียวต่อการซิงก์ แล้วปรับตามที่แก้)
var KEYS_ = {};
function keysOf_(sh) {
  var name = sh.getName();
  if (!KEYS_[name]) {
    var n = sh.getLastRow();
    KEYS_[name] = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  }
  return KEYS_[name];
}
function upsert_(sh, key, row) {
  var full = [key].concat(txtCells_(row));
  var ks = keysOf_(sh), i = ks.indexOf(key);
  if (i >= 0) sh.getRange(i + 2, 1, 1, full.length).setValues([full]);
  else { sh.getRange(ks.length + 2, 1, 1, full.length).setValues([full]); ks.push(key); }
}
function appendRows_(sh, key, rows) {
  var ks = keysOf_(sh);
  sh.getRange(ks.length + 2, 1, rows.length, rows[0].length).setValues(rows);
  rows.forEach(function () { ks.push(key); });
}
function removeKey_(sh, key) {
  var ks = keysOf_(sh);
  for (var i = ks.length - 1; i >= 0; i--) if (ks[i] === key) { sh.deleteRow(i + 2); ks.splice(i, 1); }
}

/* ---------- helpers ---------- */
function ensureStore_(ss) {
  var sh = ss.getSheetByName(STORE);
  if (!sh) {
    sh = ss.insertSheet(STORE);
    sh.getRange(1, 1, 1, STORE_HEAD.length).setValues([STORE_HEAD]);
    sh.setFrozenRows(1);
  }
  return sh;
}
// บังคับให้ข้อความที่หน้าตาเหมือนตัวเลข/วันที่ (เช่น รหัสสาขา 001, 2026-12-14) ถูกเก็บเป็นข้อความ
function txt_(v) { return typeof v === 'string' && v !== '' && /^[\d\s+\-.\/:=]/.test(v) ? "'" + v : v; }
function txtRow_(r) { return r.map(function (v, i) { return (i === 5 || i === 7 || i === 8) ? v : txt_(v); }); }
function txtCells_(r) { return (r || []).map(txt_); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
