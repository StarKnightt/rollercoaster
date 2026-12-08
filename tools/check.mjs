// Runs the world-taste art check against the built game: serves the folder on a throwaway port, runs world-check in a
// visible Chromium (so it uses the GPU), and always takes the server and the child down again.
//   node tools/check.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

const SKILL = process.env.WORLD_TASTE || 'F:/world-taste/skills/world-taste';
const script = `${SKILL}/scripts/world-check.mjs`;
if (!existsSync(script)) { console.error(`world-check not found at ${script} (set WORLD_TASTE)`); process.exit(2); }

const server = http.createServer(async (req, res) => {
  if (new URL(req.url, 'http://x').pathname !== '/') return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', connection: 'close' });
  res.end(await readFile('dist/index.html'));
});
let child = null;
const bye = (code, why) => {
  if (why) console.error('[teardown]', why);
  if (child && child.exitCode === null) child.kill();
  server.close();
  server.closeAllConnections();
  process.exit(code);
};
process.on('SIGINT', () => bye(130, 'interrupted'));
process.on('SIGTERM', () => bye(143, 'terminated'));
process.on('uncaughtException', (e) => bye(1, e));
process.on('unhandledRejection', (e) => bye(1, e));

server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  child = spawn(process.execPath, [script, '--url', url, '--refs', 'refs', '--out', '.world-check', '--headed', '--wait', '60000', ...process.argv.slice(2)], { stdio: 'inherit' });
  const guard = setTimeout(() => bye(1, 'world-check took too long'), 8 * 60000);
  child.on('exit', (code) => { clearTimeout(guard); bye(code ?? 1); });
});
