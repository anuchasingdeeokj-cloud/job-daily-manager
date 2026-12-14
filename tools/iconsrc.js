// ไอคอน Job Daily Manager — สร้าง SVG ต้นฉบับ (ใช้ร่วมกับ render-icons.js)
// variant: 'full' (มุมมน + ข้อความ), 'maskable' (เต็มกรอบ, เนื้อหาอยู่ในพื้นที่ปลอดภัย 80%), 'mark' (ไม่มีข้อความ สำหรับ favicon)
function iconSVG(variant) {
  const full = variant !== 'maskable', mark = variant === 'mark';
  const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2F5E3B"/><stop offset=".55" stop-color="#194424"/><stop offset="1" stop-color="#0D2614"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.82" cy="0.12" r="0.62">
      <stop offset="0" stop-color="#9EBD21" stop-opacity=".62"/><stop offset=".55" stop-color="#9EBD21" stop-opacity=".12"/><stop offset="1" stop-color="#9EBD21" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="0.08" cy="0.98" r="0.5">
      <stop offset="0" stop-color="#FE871A" stop-opacity=".35"/><stop offset="1" stop-color="#FE871A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sun" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#FFDA19"/><stop offset="1" stop-color="#FE871A"/>
    </linearGradient>
    <linearGradient id="leaf" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#7FA319"/><stop offset="1" stop-color="#C9E54B"/>
    </linearGradient>
    <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFEF5"/><stop offset="1" stop-color="#F1EEDC"/>
    </linearGradient>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#06170B" flood-opacity=".45"/></filter>
  </defs>`;
  const bg = full
    ? `<rect width="512" height="512" rx="112" fill="url(#bg)"/><rect width="512" height="512" rx="112" fill="url(#glow)"/><rect width="512" height="512" rx="112" fill="url(#glow2)"/>`
    : `<rect width="512" height="512" fill="url(#bg)"/><rect width="512" height="512" fill="url(#glow)"/><rect width="512" height="512" fill="url(#glow2)"/>`;
  const check = (y, done) => done
    ? `<circle cx="212" cy="${y}" r="17" fill="#9EBD21"/><path d="M203 ${y} l6.5 6.5 l12 -13" fill="none" stroke="#FFFEF5" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
       <rect x="241" y="${y - 7}" width="92" height="14" rx="7" fill="#C7D6BE"/>`
    : `<circle cx="212" cy="${y}" r="15" fill="none" stroke="#FE871A" stroke-width="5"/>
       <rect x="241" y="${y - 7}" width="64" height="14" rx="7" fill="#F6C99B"/>`;
  const board = `
  <g filter="url(#sh)">
    <rect x="164" y="${mark ? 112 : 70}" width="184" height="${mark ? 268 : 224}" rx="28" fill="url(#paper)"/>
  </g>`;
  const clipY = mark ? 96 : 54;
  const rows = mark ? [178, 238, 298] : [134, 184, 234];
  const content = `
  ${board}
  <rect x="212" y="${clipY}" width="88" height="38" rx="15" fill="url(#sun)"/>
  <circle cx="256" cy="${clipY + 14}" r="7.5" fill="#194424"/>
  ${check(rows[0], true)}${check(rows[1], true)}${check(rows[2], false)}
  <g transform="translate(${mark ? 338 : 334} ${mark ? 116 : 76}) rotate(-28)">
    <path d="M0 0 C 22 -34, 70 -40, 92 -30 C 84 -2, 46 26, 0 0 Z" fill="url(#leaf)"/>
    <path d="M4 -2 C 30 -14, 58 -22, 84 -28" fill="none" stroke="#5E7F12" stroke-width="3.5" stroke-linecap="round"/>
  </g>
  <circle cx="${mark ? 150 : 146}" cy="${mark ? 132 : 92}" r="9" fill="#FFDA19"/>
  <circle cx="${mark ? 132 : 128}" cy="${mark ? 160 : 120}" r="5" fill="#FE871A" opacity=".9"/>`;
  const text = mark ? '' : `
  <text x="256" y="372" text-anchor="middle" font-family="'Segoe UI Black','Arial Black','Segoe UI',Arial,sans-serif" font-weight="900" font-size="66" letter-spacing="-1" fill="#FFFEF5">Job Daily</text>
  <g filter="url(#sh)"><rect x="118" y="400" width="276" height="64" rx="32" fill="url(#sun)"/></g>
  <text x="256" y="443" text-anchor="middle" font-family="'Segoe UI Black','Arial Black','Segoe UI',Arial,sans-serif" font-weight="900" font-size="33" fill="#194424">To P'Zoll</text>`;
  const inner = content + text;
  const body = variant === 'maskable' ? `<g transform="translate(256 256) scale(.8) translate(-256 -256)">${inner}</g>` : inner;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${defs}${bg}${body}</svg>`;
}
module.exports = { iconSVG };
