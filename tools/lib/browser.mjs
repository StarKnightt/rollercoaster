// Opens the built game in real Chrome on the discrete GPU, without any server: the page is fulfilled from disk.
// Every exit path closes the browser, and a software rasteriser is a hard error.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const GPU_ARGS = [
  '--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
  '--force_high_performance_gpu', '--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required',
];

const open = new Set();
let guarded = false;
function guard() {
  if (guarded) return;
  guarded = true;
  const bye = async (code, why) => {
    if (why) console.error('[teardown]', why);
    for (const b of open) { try { await b.close(); } catch {} }
    process.exit(code);
  };
  process.on('SIGINT', () => bye(130, 'interrupted'));
  process.on('SIGTERM', () => bye(143, 'terminated'));
  process.on('uncaughtException', (e) => bye(1, e));
  process.on('unhandledRejection', (e) => bye(1, e));
}

export async function openGame({
  html = 'dist/index.html', query = '', width = 1280, height = 720, dpr = 1, headless = true,
  mobile = false, routes = null, quiet = false, readyTimeout = 120000, webgl = false,
} = {}) {
  guard();
  const browser = await chromium.launch({ channel: 'chromium', headless, args: GPU_ARGS });
  open.add(browser);
  const close = async () => { open.delete(browser); try { await browser.close(); } catch {} };
  try {
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile,
    });
    const page = await context.newPage();
    // pretend to be a device without WebGPU, to exercise the WebGL2 fallback
    if (webgl) await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }));
    const errors = [];
    page.on('pageerror', (e) => { errors.push(String(e.stack || e)); console.error('[pageerror]', e.message); });
    page.on('console', (m) => {
      const t = m.text();
      if (m.type() === 'error' || /THREE\.\w+.*(error|Error)|Shader|WGSL|pipeline.*invalid|Invalid (Render|Compute)Pipeline/.test(t)) {
        if (!/favicon/.test(t)) errors.push(t);
        console.error('[page error]', t.slice(0, 600));
      } else if (!quiet && (m.type() === 'warning' || /^\[/.test(t))) {
        console.log('[page]', t.slice(0, 300));
      }
    });
    const body = readFileSync(resolve(html));
    await page.route('https://park.local/**', async (route) => {
      const url = new URL(route.request().url());
      if (routes && (await routes(url, route))) return;
      if (url.pathname === '/index.html' || url.pathname === '/') return route.fulfill({ body, contentType: 'text/html; charset=utf-8' });
      return route.fulfill({ status: 404, body: '' });
    });
    await page.goto(`https://park.local/index.html?${query}`, { waitUntil: 'load' });

    const gpu = await page.evaluate(async () => {
      const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
      const gl = document.createElement('canvas').getContext('webgl2');
      const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
      return {
        webgpu: a ? `${a.info?.vendor} ${a.info?.architecture} ${a.info?.description}` : 'none',
        webgl: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown',
      };
    });
    console.log(`[gpu] webgpu: ${gpu.webgpu} | webgl: ${gpu.webgl}`);
    if (/swiftshader|llvmpipe|software|basic render/i.test(gpu.webgl) || !(webgl ? /nvidia/i.test(gpu.webgl) : /nvidia/i.test(gpu.webgpu))) {
      throw new Error(`not on the discrete GPU: ${gpu.webgpu} / ${gpu.webgl}`);
    }

    await page.waitForFunction(() => window.__ready || window.__failed, null, { timeout: readyTimeout, polling: 100 });
    const failed = await page.evaluate(() => window.__failed || null);
    if (failed) throw new Error(`game failed to start: ${failed}`);
    return { browser, context, page, errors, close };
  } catch (e) {
    await close();
    throw e;
  }
}

/** Tiny argv parser: --key value or --flag. */
export function args(defaults = {}) {
  const out = { ...defaults, _: [] };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith('--')) {
      const key = a[i].slice(2);
      if (i + 1 < a.length && !a[i + 1].startsWith('--')) out[key] = a[++i];
      else out[key] = true;
    } else out._.push(a[i]);
  }
  return out;
}
