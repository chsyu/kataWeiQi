import fs from 'node:fs/promises';
import path from 'node:path';

const projectRoot = path.resolve(import.meta.dirname, '..');
const ortSrcDir = path.join(projectRoot, 'node_modules', 'onnxruntime-web', 'dist');
const ortOutDir = path.join(projectRoot, 'public', 'ort');

const RUNTIME_FILES = [
  'ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm',
];

async function main() {
  await fs.mkdir(ortOutDir, { recursive: true });
  await Promise.all(
    RUNTIME_FILES.map(async (name) => {
      const src = path.join(ortSrcDir, name);
      const dst = path.join(ortOutDir, name);
      await fs.copyFile(src, dst);
    })
  );
  console.log(`Copied ${RUNTIME_FILES.length} ONNX Runtime files to ${path.relative(projectRoot, ortOutDir)}/`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
