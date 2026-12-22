// usage: node render.js test t1,t2,...   |   node render.js full [workers]
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = __dirname, PORT = 8765 + Math.floor(Math.random() * 500);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const srv = http.createServer((q, r) => {
  const url = decodeURIComponent(q.url.split('?')[0]);
  if (url === '/favicon.ico') { r.writeHead(204); return r.end(); }
  if (url === '/scene.js') { // engine.js with shots.js dropped in
    const js = fs.readFileSync(path.join(ROOT, 'engine.js'), 'utf8').replace('/*__SHOTS__*/', () => fs.readFileSync(path.join(ROOT, 'shots.js'), 'utf8'));
    r.writeHead(200, { 'Content-Type': 'text/javascript' }); return r.end(js);
  }
  const f = path.join(ROOT, url);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT, '127.0.0.1');
const CHROME = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  (process.env.LOCALAPPDATA || '') + '/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && fs.existsSync(p));
if (!CHROME) { console.error('Google Chrome not found. Set CHROME_PATH.'); process.exit(1); }
const GL = { win32: '--use-angle=d3d11', darwin: '--use-angle=metal' }[process.platform] || '--enable-unsafe-swiftshader';
async function open(browser) {
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', e => { console.error('[pageerror]', e.message); process.exit(1); });
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  await page.waitForFunction('window.ready === true', { timeout: 180000 });
  return page;
}
(async () => {
  const [mode, arg] = process.argv.slice(2);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 600000,
    args: [GL, '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--force-color-profile=srgb', '--hide-scrollbars'] });
  const page0 = await open(browser);
  const info = await page0.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const d = gl.getExtension('WEBGL_debug_renderer_info'); return { total: window.TOTAL, fps: window.FPS, gpu: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?' }; });
  console.log(info);
  if (mode === 'test') {
    fs.rmSync('test', { recursive: true, force: true }); fs.mkdirSync('test'); let k = 0;
    for (const s of arg.split(',')) {
      const i = Math.round(parseFloat(s) * info.fps);
      await page0.evaluate(i => window.renderFrame(i), i);
      await page0.screenshot({ path: `test/t_${String(k++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 88 });
    }
  } else {
    const N = Math.ceil(info.total * info.fps), workers = parseInt(arg || '3');
    fs.rmSync('frames', { recursive: true, force: true }); fs.mkdirSync('frames');
    const pages = [page0]; const extra = []; for (let w = 1; w < workers; w++) { const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 600000, args: [GL, '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars'] }); extra.push(b); pages.push(await open(b)); }
    let next = 0, done = 0; const t0 = Date.now(); const cuts = new Array(N);
    await Promise.all(pages.map(async p => {
      while (true) {
        const i = next++; if (i >= N) break;
        cuts[i] = await p.evaluate(i => { window.renderFrame(i); return window.getCut(); }, i);
        await p.screenshot({ path: `frames/f_${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95, optimizeForSpeed: true });
        if (++done % 60 === 0) console.log(`${done}/${N}  ${((Date.now() - t0) / done).toFixed(0)}ms/f`);
      }
    }));
    for (const b of extra) await b.close();
    const uniq = [...new Set(cuts.map(c => c.toFixed(3)))].map(Number).sort((a, b) => a - b);
    fs.writeFileSync('cuts.json', JSON.stringify(uniq));
    console.log('done', N, 'frames in', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });

