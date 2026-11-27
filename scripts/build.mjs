import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

async function runBuild() {
  // 1. Clean dist/
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'assets'), { recursive: true });

  // 2. Bundle TypeScript entry into both root ./assets/ (GitHub Pages / Express) and ./dist/assets/ (Vercel)
  const commonEsbuild = {
    entryPoints: [path.join(rootDir, 'src', 'main.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    sourcemap: true,
    target: ['es2020'],
  };

  await build({
    ...commonEsbuild,
    outfile: path.join(rootDir, 'assets', 'studio-bundle.js'),
  });

  await build({
    ...commonEsbuild,
    outfile: path.join(distDir, 'assets', 'studio-bundle.js'),
  });

  // 3. Copy index.html into dist/
  fs.copyFileSync(path.join(rootDir, 'index.html'), path.join(distDir, 'index.html'));

  // 4. Copy public/assets into dist/public/assets so ./public/assets/... resolves identically on Vercel
  const srcPublicAssets = path.join(rootDir, 'public', 'assets');
  const distPublicAssets = path.join(distDir, 'public', 'assets');
  if (fs.existsSync(srcPublicAssets)) {
    fs.cpSync(srcPublicAssets, distPublicAssets, {
      recursive: true,
      filter: (src) => path.basename(src) !== 'image_c22be04c.png',
    });
  }

  console.log('Build complete: ./assets/studio-bundle.js and ./dist/ ready for Vercel & GitHub Pages.');
}

runBuild().catch((err) => {
  console.error(err);
  process.exit(1);
});
