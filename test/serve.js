// เสิร์ฟ index.html สำหรับทดสอบ: node test/serve.js [port]
const http = require('http'), fs = require('fs'), path = require('path');
const port = +process.argv[2] || 8811, file = path.join(__dirname, '..', 'index.html');
http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(file)); })
  .listen(port, () => console.log('serving on', port));
