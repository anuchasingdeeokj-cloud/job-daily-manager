// สร้างบัญชีทดสอบใน Firebase Emulator (เครื่องนี้เท่านั้น ไม่เกี่ยวกับโปรเจกต์จริง)
// ใช้: firebase emulators:start --only auth,firestore --project demo-okj  แล้ว  node test/seed-emulator.js
// สร้างบัญชี Auth + สิทธิ์ใน /users (admin เท่านั้น — บัญชีอื่นให้ผู้ดูแลเพิ่มในแอป หรือส่ง --all เพื่อสร้างทุกบทบาท)
const USERS = [
  { email: 'admin@test.okj', password: 'test-admin-pass', role: 'admin', branches: [], name: 'ผู้ดูแล (ทดสอบ)' },
  { email: 'exec@test.okj', password: 'test-exec-pass', role: 'exec', branches: [], name: 'ผู้บริหาร (ทดสอบ)' },
  { email: 's01@test.okj', password: 'test-s01-pass', role: 'branch', branches: ['B001'], name: 'ผจก. B001 (ทดสอบ)' },
  { email: 's02@test.okj', password: 'test-s02-pass', role: 'branch', branches: ['B002'], name: 'ผจก. B002 (ทดสอบ)' },
  { email: 'nobody@test.okj', password: 'test-nobody-pass', role: null },
];
const ALL = process.argv.includes('--all');
const FS = 'http://127.0.0.1:8080/v1/projects/demo-okj/databases/(default)/documents';
const S = v => ({ stringValue: String(v) });
(async () => {
  for (const u of USERS) {
    const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: u.email, password: u.password, returnSecureToken: true }) });
    let j = await r.json();
    let note = r.ok ? 'created' : (j.error && j.error.message);
    if (!r.ok) j = await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: u.email, password: u.password, returnSecureToken: true }) })).json();
    if (u.role && (ALL || u.role === 'admin')) {
      const fields = { email: S(u.email), name: S(u.name), role: S(u.role), branches: { arrayValue: { values: u.branches.map(S) } }, active: { booleanValue: true }, uid: S(j.localId),
        updatedAt: { integerValue: String(Date.now()) }, updatedBy: S('seed'), createdAt: { integerValue: String(Date.now()) }, createdBy: S('seed') };
      const w = await fetch(`${FS}/users/${encodeURIComponent(u.email)}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
      note += w.ok ? ` · role ${u.role}` : ` · role FAILED ${w.status}`;
    }
    console.log(u.email, note);
  }
})();
