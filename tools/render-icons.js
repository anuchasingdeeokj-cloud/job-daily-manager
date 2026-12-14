// แปลง SVG → PNG ทุกขนาดด้วย headless Edge
// ใช้: node tools/render-icons.js icons   (แก้ดีไซน์ที่ tools/iconsrc.js)
const { launch, sleep } = require('./cdp'), fs = require('fs'), path = require('path');
const { iconSVG } = require('./iconsrc');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'icons')); fs.mkdirSync(OUT, { recursive: true });
const JOBS = [
  ['icon-192.png', 'full', 192, true], ['icon-512.png', 'full', 512, true],
  ['icon-maskable-512.png', 'maskable', 512, false], ['icon-maskable-192.png', 'maskable', 192, false],
  ['apple-touch-icon.png', 'maskable', 180, false], ['favicon-32.png', 'mark', 32, true], ['favicon-16.png', 'mark', 16, true],
  
];
(async () => {
  fs.writeFileSync(path.join(OUT, 'icon.svg'), iconSVG('full'));
  fs.writeFileSync(path.join(OUT, 'favicon.svg'), iconSVG('mark'));
  const B = await launch('icons', 9321, 'about:blank');
  await sleep(800);
  await B.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [file, variant, size] of JOBS) {
    await B.vp(size, size, 0);
    const svg = iconSVG(variant).replace('width="512" height="512"', `width="${size}" height="${size}"`);
    await B.ev(`document.documentElement.style.background='transparent';document.body.style.cssText='margin:0;background:transparent';document.body.innerHTML=${JSON.stringify(svg)};await document.fonts.ready;return 1`);
    await sleep(120);
    await B.shot(path.join(OUT, file), { x: 0, y: 0, width: size, height: size });
    console.log('wrote', file);
  }
  B.kill(); process.exit(0);
})();
