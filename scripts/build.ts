import { build } from 'esbuild';
import * as fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const publicDir = path.join(root, 'public');

await fs.rm(dist, { recursive: true, force: true });
await fs.mkdir(dist, { recursive: true });

try {
  await fs.cp(publicDir, dist, { recursive: true });
} catch {
  // optional public dir copy failure is ignored
}

const indexPath = path.join(dist, 'index.html');
try {
  let html = await fs.readFile(indexPath, 'utf8');
  html = html.replace(/\/src\/main\.ts/g, '/main.js');
  await fs.writeFile(indexPath, html);
} catch {
  // index replacement optional
}

await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/main.js',
  bundle: true,
  format: 'esm',
  sourcemap: true,
  minify: true,
  target: ['es2019']
});

console.log('Built to ./dist');
