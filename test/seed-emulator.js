// สร้างบัญชีทดสอบใน Firebase Auth Emulator (เครื่องนี้เท่านั้น ไม่เกี่ยวกับโปรเจกต์จริง)
// ใช้: firebase emulators:start --only auth,firestore --project demo-okj  แล้ว  node test/seed-emulator.js
const USERS = [
  { email: 's01@test.okj', password: 'test-s01-pass' },
  { email: 's02@test.okj', password: 'test-s02-pass' },
];
(async () => {
  for (const u of USERS) {
    const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...u, returnSecureToken: true }) });
    const j = await r.json();
    console.log(u.email, r.ok ? 'created' : (j.error && j.error.message));
  }
})();
