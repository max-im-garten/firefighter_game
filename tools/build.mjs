// Packs the game into one HTML file: dist/drop-everything.html (scripts, styles and fonts inlined).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), rd = f => readFileSync(join(root, f), 'utf8');
let css = rd('css/style.css').replace(/url\('\.\.\/(assets\/fonts\/[^']+)'\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(join(root, f)).toString('base64')})`);
let html = rd('index.html').replace(/<link rel="stylesheet" href="css\/style.css">/, () => `<style>\n${css}</style>`).replace(/<script src="(src\/[^"]+)"><\/script>/g, (_, f) => `<script>\n${rd(f)}</script>`);
mkdirSync(join(root, 'dist'), { recursive: true }); writeFileSync(join(root, 'dist/drop-everything.html'), html); console.log('dist/drop-everything.html', (html.length / 1024).toFixed(0) + ' KB');
