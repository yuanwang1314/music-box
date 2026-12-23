// Build: bundle src/main.js (+ three.js) and inline CSS/JS into a single offline index.html
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rollup } from 'rollup';
import nodeResolve from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';

const root = dirname(fileURLToPath(import.meta.url));
const src = (...p) => join(root, 'src', ...p);

const minify = !process.argv.includes('--no-minify');

const bundle = await rollup({
  input: src('main.js'),
  plugins: [nodeResolve({ browser: true })],
  onwarn(warning, warn) {
    if (warning.code === 'CIRCULAR_DEPENDENCY') return;
    warn(warning);
  },
});

const { output } = await bundle.generate({
  format: 'iife',
  plugins: minify ? [terser({ format: { comments: false }, compress: { passes: 2 } })] : [],
});
const js = output[0].code;

let html = await readFile(src('index.html'), 'utf8');
const css = await readFile(src('styles.css'), 'utf8');

const cssTag = /<link\s+rel=["']stylesheet["']\s+href=["']\.?\/?styles\.css["']\s*\/?>/i;
const jsTag = /<script\s+src=["']\.?\/?app\.js["']\s+defer\s*>\s*<\/script>/i;

if (!cssTag.test(html)) throw new Error('src/index.html: missing <link rel="stylesheet" href="styles.css">');
if (!jsTag.test(html)) throw new Error('src/index.html: missing <script src="app.js" defer></script>');

html = html.replace(cssTag, () => `<style>\n${css}\n</style>`);
html = html.replace(jsTag, () => `<script>\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`);

await writeFile(join(root, 'index.html'), html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0);
console.log(`built index.html  (${kb} KB${minify ? ', minified' : ', unminified'})`);
