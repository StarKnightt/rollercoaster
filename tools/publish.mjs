// Copies the single-file build to ./index.html (GitHub Pages serves the repo root).
import { copyFileSync, readFileSync, statSync } from 'node:fs';

copyFileSync('dist/index.html', 'index.html');
const html = readFileSync('index.html', 'utf8');
const external = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="(?!data:)([^"]+)"/g)].map((m) => m[1]);
console.log(`index.html ${(statSync('index.html').size / 1024).toFixed(0)} KB, external refs: ${external.length ? external.join(', ') : 'none'}`);
