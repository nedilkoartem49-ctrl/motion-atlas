import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const AUDIO_PATH = path.join(__dirname, 'soundtrack.wav');
const OUTPUT_PATH = path.resolve(__dirname, '..', 'motion_showreel_2026.mp4');

const W = 1920;
const H = 1080;
const FPS = 60;
const EXPECTED_BYTES = W * H * 4;
const TOTAL_FRAMES = 900;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

const startTime = Date.now();
let framesReceived = 0;
let edgeProc = null;

console.log(`Starting ffmpeg -> ${OUTPUT_PATH}`);
const ff = spawn('ffmpeg', [
  '-y',
  '-f', 'rawvideo',
  '-pix_fmt', 'rgba',
  '-s', `${W}x${H}`,
  '-r', `${FPS}`,
  '-i', 'pipe:0',
  '-i', AUDIO_PATH,
  '-c:v', 'libx264',
  '-profile:v', 'high',
  '-level', '4.2',
  '-crf', '15',
  '-preset', 'medium',
  '-pix_fmt', 'yuv420p',
  '-color_primaries', 'bt709',
  '-color_trc', 'bt709',
  '-colorspace', 'bt709',
  '-c:a', 'aac',
  '-b:a', '256k',
  '-ar', '48000',
  '-movflags', '+faststart',
  '-shortest',
  OUTPUT_PATH,
], { stdio: ['pipe', 'ignore', 'pipe'] });

let ffErr = '';
ff.stderr.on('data', (d) => { ffErr += d.toString(); });

const ffClosed = new Promise((resolve, reject) => {
  ff.on('close', (code) => {
    if (code === 0) resolve();
    else reject(new Error(`ffmpeg exited with code ${code}\n${ffErr.slice(-1200)}`));
  });
  ff.on('error', reject);
});

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, 'http://127.0.0.1');

  if (req.method === 'POST' && urlObj.pathname === '/frame') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const buf = Buffer.concat(chunks);
      if (buf.length !== EXPECTED_BYTES) {
        res.writeHead(400);
        res.end(`Bad frame size: ${buf.length}`);
        return;
      }
      framesReceived++;
      if (framesReceived % 100 === 0 || framesReceived === TOTAL_FRAMES) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        console.log(`Rendered frame ${framesReceived}/${TOTAL_FRAMES} (${elapsed}s)`);
      }

      const ok = ff.stdin.write(buf);
      if (ok) {
        res.writeHead(200);
        res.end('ok');
      } else {
        ff.stdin.once('drain', () => {
          res.writeHead(200);
          res.end('ok');
        });
      }
    });
    return;
  }

  if (req.method === 'POST' && urlObj.pathname === '/done') {
    res.writeHead(200);
    res.end('bye');
    console.log(`All ${framesReceived} frames piped! Finalizing MP4...`);
    ff.stdin.end();
    ffClosed.then(() => {
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      const sizeMB = (fs.statSync(OUTPUT_PATH).size / (1024 * 1024)).toFixed(2);
      console.log(`DONE! Output: ${OUTPUT_PATH} (${sizeMB} MB) in ${elapsed}s`);
      if (edgeProc) edgeProc.kill();
      server.close();
      process.exit(0);
    }).catch((err) => {
      console.error(err);
      if (edgeProc) edgeProc.kill();
      server.close();
      process.exit(1);
    });
    return;
  }

  if (req.method === 'POST' && urlObj.pathname === '/error') {
    let body = '';
    req.on('data', (c) => body += c);
    req.on('end', () => {
      console.error('BROWSER ERROR:\n', body);
      res.writeHead(200);
      res.end('ack');
      ff.kill();
      if (edgeProc) edgeProc.kill();
      server.close();
      process.exit(1);
    });
    return;
  }

  // Static files
  let relPath = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
  const fullPath = path.join(__dirname, relPath);
  if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(0, '127.0.0.1', () => {
  const port = server.address().port;
  const targetUrl = `http://127.0.0.1:${port}/index.html?render=1`;
  console.log(`Render server listening at ${targetUrl}`);
  edgeProc = spawn(EDGE_PATH, [
    '--headless=new',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    `--window-size=${W},${H}`,
    targetUrl,
  ], { stdio: 'ignore' });
});
