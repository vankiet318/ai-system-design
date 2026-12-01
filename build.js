// Build: inline styles/, js/ and chapters/ into one file, dist/index.html.
//   node build.js          -> writes dist/index.html (what Vercel serves, and the single-file artifact)
//   node build.js --serve  -> serves this folder at http://localhost:5173 for editing (index.html loads the separate files)
const fs = require('fs');
const path = require('path');
const ROOT = __dirname;
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function build() {
  let html = read('index.html');
  // <link rel="stylesheet" href="styles/x.css"> -> <style>…</style>
  html = html.replace(/<link rel="stylesheet" href="(styles\/[^"]+\.css)">\n?/g, (_, f) => `<style>\n${read(f)}</style>\n`);
  // chapters -> one JSON block the app reads instead of fetching
  const ix = JSON.parse(read('chapters/index.json'));
  const book = {
    chapters: ix.chapters.map(c => ({ file: c.file, title: c.title, md: read(`chapters/${c.file}.md`) })),
    anchors: ix.anchors || {},
  };
  const bookTag = `<script type="application/json" id="book">${JSON.stringify(book).replace(/</g, '\\u003c')}</script>\n`;
  // <script src="js/x.js"></script> -> inline (CDN scripts stay as they are); the book goes before the first one
  let first = true;
  html = html.replace(/<script src="(js\/[^"]+\.js)"><\/script>\n?/g, (_, f) => {
    const tag = `<script>\n${read(f).replace(/<\/script/gi, '<\\/script')}</script>\n`;
    const out = (first ? bookTag : '') + tag;
    first = false;
    return out;
  });
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'dist/index.html'), html);
  console.log(`dist/index.html  ${Math.round(html.length / 1024)} KB  (${book.chapters.length} chapters)`);
}

function serve(port = Number(process.env.PORT) || 5173) {
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.md': 'text/markdown', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = require('http').createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(ROOT, url === '/' ? 'index.html' : url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': (types[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  // port busy (e.g. another dev server still running) -> try the next one
  server.on('error', err => {
    if (err.code === 'EADDRINUSE' && port < 5190) { console.log(`Port ${port} is busy, trying ${port + 1}…`); serve(port + 1); }
    else throw err;
  });
  server.listen(port, () => console.log(`Dev server: http://localhost:${port}  (Ctrl+C to stop)`));
}

if (process.argv.includes('--serve')) serve(); else build();
