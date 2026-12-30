// Packs the game two ways. Run with: npm run build
//   dist/web                      a few small files for the hosted server, so the page loads quickly
//   dist/sublevel-nine-solo.html  one file that opens without a server (solo play with bots only)
import path from 'node:path';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.dirname(fileURLToPath(import.meta.url));
const shared = { name: 'shared', setup(b) { b.onResolve({ filter: /^\/shared\// }, (a) => ({ path: path.join(root, a.path) })); } };
const options = { bundle: true, minify: true, write: false, legalComments: 'none', loader: { '.woff2': 'dataurl' }, plugins: [shared] };
const [js, css] = await Promise.all([
  build({ ...options, entryPoints: [path.join(root, 'client/main.js')], format: 'esm', target: 'es2022' }),
  build({ ...options, entryPoints: [path.join(root, 'client/style.css')] }),
]);
const code = js.outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = await readFile(path.join(root, 'client/index.html'), 'utf8');

const web = path.join(root, 'dist/web');
await rm(web, { recursive: true, force: true });
const { metafile } = await build({ ...options, write: true, metafile: true, loader: { '.woff2': 'file' }, format: 'esm', target: 'es2022', outdir: web, entryNames: 'assets/[name]-[hash]', assetNames: 'assets/[name]-[hash]', entryPoints: [path.join(root, 'client/main.js'), path.join(root, 'client/style.css')] });
const named = (ext) => '/' + path.relative(web, path.resolve(Object.keys(metafile.outputs).find((f) => f.endsWith(ext)))).replaceAll('\\', '/');
await writeFile(path.join(web, 'index.html'), page
  .replace(/<script type="importmap">.*?<\/script>\r?\n/s, () => `<link rel="modulepreload" href="${named('.js')}">\n`)
  .replace('href="style.css"', () => `href="${named('.css')}"`)
  .replace('src="main.js"', () => `src="${named('.js')}"`));
console.log('dist/web');

let html = page;
html = html
  .replace(/<script type="importmap">.*?<\/script>\n/s, '')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${css.outputFiles[0].text}</style>`)
  .replace('<script type="module" src="main.js"></script>', () => `<script>window.SOLO_BUILD = true;</script>\n<script type="module">${code}</script>`);
await mkdir(path.join(root, 'dist'), { recursive: true });
await writeFile(path.join(root, 'dist/sublevel-nine-solo.html'), html);
console.log(`dist/sublevel-nine-solo.html  ${(html.length / 1024).toFixed(0)} KB`);
