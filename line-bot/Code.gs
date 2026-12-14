/**
 * Job Daily Manager — บอทไลน์แจ้งเตือนสาขาที่ยังไม่ส่งรายงานประจำวัน
 * ทำงานบน Google Apps Script (ฟรี) อ่านข้อมูลจาก Firebase Firestore ของแอป แล้วส่งเข้ากลุ่มไลน์ผ่าน LINE Messaging API
 *
 * ค่าที่ต้องตั้งใน "การตั้งค่าโปรเจกต์ → พร็อพเพอร์ตี้ของสคริปต์" (Script Properties):
 *   LINE_TOKEN   Channel access token (long-lived) จาก LINE Developers — ห้ามแชร์
 * ค่าที่ไม่บังคับ:
 *   SEND_HOURS   เวลาส่งอัตโนมัติ (ชั่วโมง เวลาไทย) คั่นด้วย , เช่น "20" หรือ "18,21"   (ค่าเริ่มต้น 20)
 *   SEND_IF_ALL_DONE  "true" = ส่งข้อความ "ครบทุกสาขา" ด้วย (ค่าเริ่มต้น false เพื่อประหยัดโควตา)
 * ค่าที่ระบบตั้งเอง: GROUP_ID (หลังพิมพ์ "ผูกกลุ่ม <รหัส>" ในกลุ่ม), LINK_CODE (จาก setup)
 *
 * คำสั่งในกลุ่มไลน์ (ตอบกลับฟรี ไม่กินโควตา):
 *   ผูกกลุ่ม <รหัส>   ตั้งกลุ่มนี้เป็นกลุ่มรับแจ้งเตือน (รหัสได้จากการรัน setup)
 *   สถานะ            ดูว่าวันนี้สาขาไหนยังไม่ส่ง
 *   เมื่อวาน           ดูสถานะของเมื่อวาน
 */
var DEFAULT_PROJECT = 'job-daily-manager';
function projectId_() { return PropertiesService.getScriptProperties().getProperty('PROJECT_ID') || DEFAULT_PROJECT; }
var APP_URL = 'https://job-daily-manager.web.app';
var TZ = 'Asia/Bangkok';

/* ---------------- ตั้งค่า / ทดสอบ (กด Run ในหน้า Apps Script) ---------------- */

/** รันครั้งแรก: ตรวจค่า, สร้างรหัสผูกกลุ่ม, ตั้งเวลาส่งอัตโนมัติ */
function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('LINE_TOKEN')) throw new Error('ยังไม่ได้ใส่ LINE_TOKEN ใน Script Properties');
  var code = p.getProperty('LINK_CODE');
  if (!code) { code = String(Math.floor(100000 + Math.random() * 900000)); p.setProperty('LINK_CODE', code); }
  // ตรวจว่าอ่าน Firebase ได้
  var st = buildStatus_(today_());
  // ตั้งเวลาใหม่ทั้งหมด
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyCheck') ScriptApp.deleteTrigger(t); });
  hours_().forEach(function (h) { ScriptApp.newTrigger('dailyCheck').timeBased().atHour(h).everyDays(1).inTimezone(TZ).create(); });
  var bot = lineGet_('/v2/bot/info');
  Logger.log('✅ เชื่อม Firebase ได้ — มีสาขา %s สาขา, วันนี้ยังไม่ส่ง %s สาขา', st.all.length, st.missing.length);
  Logger.log('✅ บอทไลน์: %s', bot.displayName);
  Logger.log('⏰ ส่งอัตโนมัติทุกวันเวลา %s น. (เวลาไทย ±15 นาที)', hours_().join(', '));
  Logger.log('🔗 ขั้นต่อไป: เชิญบอทเข้ากลุ่มไลน์ แล้วพิมพ์ในกลุ่มว่า   ผูกกลุ่ม %s', code);
  Logger.log(p.getProperty('GROUP_ID') ? '👥 ผูกกลุ่มไว้แล้ว' : '👥 ยังไม่ได้ผูกกลุ่ม');
}

/** ส่งข้อความทดสอบเข้ากลุ่มทันที (ไม่สนว่าครบหรือไม่) */
function testSend() {
  var gid = PropertiesService.getScriptProperties().getProperty('GROUP_ID');
  if (!gid) throw new Error('ยังไม่ได้ผูกกลุ่ม — พิมพ์ "ผูกกลุ่ม <รหัส>" ในกลุ่มไลน์ก่อน');
  push_(gid, '🧪 ทดสอบ\n' + statusText_(buildStatus_(today_())));
  Logger.log('ส่งแล้ว — โควตาเดือนนี้: %s', quotaText_());
}

/** ทำงานตามเวลาที่ตั้ง: ส่งรายชื่อสาขาที่ยังไม่ส่งรายงานวันนี้ */
function dailyCheck() {
  var p = PropertiesService.getScriptProperties(), gid = p.getProperty('GROUP_ID');
  if (!gid) { Logger.log('ยังไม่ได้ผูกกลุ่ม — ข้าม'); return; }
  var st = buildStatus_(today_());
  if (!st.all.length) { Logger.log('ยังไม่มีรายชื่อสาขา — ข้าม'); return; }
  if (!st.missing.length && p.getProperty('SEND_IF_ALL_DONE') !== 'true') { Logger.log('ครบทุกสาขา — ไม่ส่ง'); return; }
  push_(gid, statusText_(st));
  Logger.log('ส่งแล้ว: ยังไม่ส่ง %s/%s สาขา', st.missing.length, st.all.length);
}

/* ---------------- Webhook จากไลน์ ---------------- */
function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || '{}');
    (body.events || []).forEach(handleEvent_);
  } catch (err) { console.error(err); }
  return ContentService.createTextOutput('OK');
}
function doGet() { return ContentService.createTextOutput('Job Daily Manager LINE bot — OK'); }

function handleEvent_(ev) {
  var src = ev.source || {}, chatId = src.groupId || src.roomId || src.userId;
  if (ev.type === 'join') {
    reply_(ev.replyToken, '👋 สวัสดีครับ บอทแจ้งเตือนรายงานประจำวัน\nให้ผู้ดูแลพิมพ์  ผูกกลุ่ม <รหัส>  เพื่อเริ่มรับแจ้งเตือนในกลุ่มนี้');
    return;
  }
  if (ev.type !== 'message' || !ev.message || ev.message.type !== 'text') return;
  var text = String(ev.message.text || '').trim(), p = PropertiesService.getScriptProperties();
  var m = text.match(/^ผูกกลุ่ม\s*(\d{6})$/);
  if (m) {
    if (m[1] !== p.getProperty('LINK_CODE')) { reply_(ev.replyToken, '⛔ รหัสไม่ถูกต้อง — ดูรหัสได้จากการรัน setup ใน Apps Script'); return; }
    p.setProperty('GROUP_ID', chatId);
    reply_(ev.replyToken, '✅ ผูกกลุ่มนี้แล้ว — จะแจ้งสาขาที่ยังไม่ส่งรายงานทุกวันเวลา ' + hours_().join(', ') + ' น.\nพิมพ์ "สถานะ" เพื่อดูตอนนี้ได้เลย');
    return;
  }
  // คำสั่งดูสถานะ ใช้ได้เฉพาะกลุ่มที่ผูกไว้
  if (chatId !== p.getProperty('GROUP_ID')) return;
  if (/^(สถานะ|ใครยังไม่ส่ง|status)$/i.test(text)) reply_(ev.replyToken, statusText_(buildStatus_(today_())));
  else if (/^เมื่อวาน$/.test(text)) reply_(ev.replyToken, statusText_(buildStatus_(shift_(today_(), -1))));
}

/* ---------------- อ่านข้อมูลจาก Firebase ---------------- */
function buildStatus_(date) {
  var org = getDoc_('settings:org') || {};
  var info = org.branchInfo || {}, reg = org.branches || [];
  var sent = {};
  runQuery_([eq_('type', 'report'), eq_('date', date)]).forEach(function (f) {
    if (f.deleted && f.deleted.booleanValue) return;
    var b = f.branch && f.branch.stringValue; if (b) sent[b.toUpperCase()] = true;
  });
  var all = reg.slice();
  Object.keys(sent).forEach(function (b) { if (all.indexOf(b) < 0) all.push(b); });
  all.sort();
  return { date: date, all: all, info: info, missing: all.filter(function (b) { return !sent[b]; }) };
}
function statusText_(st) {
  var label = function (c) { var i = st.info[c]; return i && i.name ? c + ' · ' + i.name : c; };
  if (!st.all.length) return 'ยังไม่มีรายชื่อสาขาในระบบ';
  if (!st.missing.length) return '✅ ทุกสาขาส่งรายงานประจำวัน ' + thDate_(st.date) + ' ครบแล้ว (' + st.all.length + ' สาขา)';
  var lines = st.missing.map(function (c, i) { return (i + 1) + '. ' + label(c); });
  var txt = '📝 สาขาที่ยังไม่ส่งรายงานประจำวัน ' + thDate_(st.date) + ' (' + st.missing.length + '/' + st.all.length + ' สาขา)\n' + lines.join('\n');
  if (txt.length > 4700) txt = txt.slice(0, 4700) + '\n…';
  return txt + '\n\nกรุณาส่งรายงานที่ ' + APP_URL;
}
function fsBase_() {
  return (PropertiesService.getScriptProperties().getProperty('FS_BASE') || 'https://firestore.googleapis.com/v1') +
    '/projects/' + projectId_() + '/databases/(default)/documents';
}
function fsHeaders_() {
  return { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': projectId_() };
}
function fsFetch_(url, opt) {
  opt = opt || {}; opt.headers = fsHeaders_(); opt.muteHttpExceptions = true;
  var r = UrlFetchApp.fetch(url, opt), code = r.getResponseCode(), j = JSON.parse(r.getContentText() || '{}');
  if (code === 404) return null;
  if (code >= 300) throw new Error('Firebase ' + code + ': ' + r.getContentText().slice(0, 300));
  return j;
}
function getDoc_(k) {
  // รหัสเอกสารในแอป = encodeURIComponent(k) (จุด → %2E) — ต้อง encode ซ้ำอีกชั้นเมื่อใส่ใน URL
  var id = encodeURIComponent(k).replace(/\./g, '%2E');
  var d = fsFetch_(fsBase_() + '/records/' + encodeURIComponent(id));
  if (!d || !d.fields || (d.fields.deleted && d.fields.deleted.booleanValue)) return null;
  try { return JSON.parse(d.fields.json.stringValue || 'null'); } catch (e) { return null; }
}
function eq_(field, v) { return { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: v } } }; }
function runQuery_(filters) {
  var q = { structuredQuery: { from: [{ collectionId: 'records' }], where: { compositeFilter: { op: 'AND', filters: filters } }, limit: 1000 } };
  var res = fsFetch_(fsBase_() + ':runQuery', { method: 'post', contentType: 'application/json', payload: JSON.stringify(q) }) || [];
  return res.filter(function (x) { return x.document; }).map(function (x) { return x.document.fields || {}; });
}

/* ---------------- LINE Messaging API ---------------- */
function lineBase_() { return PropertiesService.getScriptProperties().getProperty('LINE_API') || 'https://api.line.me'; }
function lineCall_(path, payload, method) {
  var token = PropertiesService.getScriptProperties().getProperty('LINE_TOKEN');
  if (!token) throw new Error('ยังไม่ได้ใส่ LINE_TOKEN');
  var opt = { method: method || 'post', headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  if (payload) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(payload); }
  var r = UrlFetchApp.fetch(lineBase_() + path, opt), code = r.getResponseCode();
  if (code >= 300) throw new Error('LINE ' + code + ': ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText() || '{}');
}
function lineGet_(path) { return lineCall_(path, null, 'get'); }
function push_(to, text) { return lineCall_('/v2/bot/message/push', { to: to, messages: [{ type: 'text', text: text }] }); }
function reply_(token, text) { if (token) lineCall_('/v2/bot/message/reply', { replyToken: token, messages: [{ type: 'text', text: text }] }); }
function quotaText_() {
  try { var q = lineGet_('/v2/bot/message/quota'), u = lineGet_('/v2/bot/message/quota/consumption');
    return 'ใช้ไป ' + u.totalUsage + (q.type === 'limited' ? ' / ' + q.value : '') + ' ข้อความ'; } catch (e) { return '-'; }
}

/* ---------------- เวลา ---------------- */
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function shift_(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function thDate_(iso) { var p = iso.split('-'); return (+p[2]) + '/' + (+p[1]) + '/' + (+p[0] + 543); }
function hours_() {
  var v = PropertiesService.getScriptProperties().getProperty('SEND_HOURS') || '20';
  var h = v.split(',').map(function (x) { return parseInt(x, 10); }).filter(function (x) { return x >= 0 && x <= 23; });
  return h.length ? h : [20];
}
