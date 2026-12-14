// Minimal CDP driver for headless Edge
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function launch(name, port, url, extra = []) {
  const dir = path.join(__dirname, 'prof_' + name); fs.rmSync(dir, { recursive: true, force: true });
  const p = spawn(EDGE, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + dir, '--no-first-run', '--hide-scrollbars', '--window-size=1400,900', ...extra, url], { stdio: 'ignore' });
  let ws;
  for (let i = 0; i < 80 && !ws; i++) { await sleep(250); try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const t = l.find(x => x.type === 'page'); if (t) ws = t.webSocketDebuggerUrl } catch (e) { } }
  const sock = new WebSocket(ws); await new Promise(r => sock.onopen = r);
  let id = 0; const pend = {}; const logs = [];
  sock.onmessage = m => { const j = JSON.parse(m.data); if (j.id && pend[j.id]) { pend[j.id](j); delete pend[j.id] }
    if (j.method === 'Runtime.exceptionThrown') logs.push('EXC ' + String(j.params.exceptionDetails.exception && j.params.exceptionDetails.exception.description || j.params.exceptionDetails.text).slice(0, 300));
    if (j.method === 'Runtime.consoleAPICalled' && j.params.type === 'error') logs.push('ERR ' + j.params.args.map(a => a.value || a.description).join(' ').slice(0, 300)); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; sock.send(JSON.stringify({ id: i, method, params })) });
  await send('Runtime.enable'); await send('Page.enable');
  const ev = async (code) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true });
    if (r.result && r.result.exceptionDetails) throw new Error(name + ': ' + (r.result.exceptionDetails.exception && r.result.exceptionDetails.exception.description || r.result.exceptionDetails.text)); return r.result && r.result.result.value };
  const shot = async (file, clip) => { const r = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: { ...clip, scale: 1 } } : {})); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')) };
  const vp = async (w, h, mobile) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile }); await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile, maxTouchPoints: mobile ? 5 : 0 }) };
  return { ev, logs, send, shot, vp, kill: () => p.kill() };
}
module.exports = { launch, sleep };
