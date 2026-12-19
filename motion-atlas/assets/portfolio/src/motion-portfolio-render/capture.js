// usage: node capture.js <html> <out.mp4|outdir> <fps> [stills: t1,t2,...]
const puppeteer = require('puppeteer-core');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const [html, out, fpsArg, stills] = process.argv.slice(2);
const fps = +fpsArg || 60, DUR = 15;
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--hide-scrollbars', '--force-color-profile=srgb'],
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file:///' + path.resolve(html).replace(/\\/g, '/') + '?capture', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const info = await page.evaluate(() => {
    const g = document.getElementById('gl').getContext('webgl');
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    return ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a';
  });
  console.log('GL renderer:', info);
  if (stills) {
    fs.mkdirSync(out, { recursive: true });
    for (const s of stills.split(',')) {
      const t = +s;
      const ms = Date.now();
      await page.evaluate(t => window.renderFrame(t), t);
      await page.screenshot({ path: path.join(out, `t${t.toFixed(2)}.png`) });
      console.log('still', t, Date.now() - ms, 'ms');
    }
    await browser.close();
    return;
  }
  const total = Math.round(fps * DUR);
  const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'ignore', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await page.evaluate(t => window.renderFrame(t), i / fps);
    const buf = await page.screenshot({ type: 'png', optimizeForSpeed: true });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 60 === 0) console.log(`frame ${i}/${total}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  const events = await page.evaluate(() => window.__events);
  fs.writeFileSync(out.replace(/\.mp4$/, '.events.json'), JSON.stringify(events));
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('done', ((Date.now() - t0) / 1000).toFixed(1), 's');
})();
