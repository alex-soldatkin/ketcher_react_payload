import fs from 'node:fs';

const TARGETS = [
  'node_modules/ketcher-standalone/dist/binaryWasm/index.modern.js',
  'node_modules/ketcher-standalone/dist/binaryWasm/index.js',
  'node_modules/ketcher-standalone/dist/binaryWasmNoRender/index.modern.js',
  'node_modules/ketcher-standalone/dist/binaryWasmNoRender/index.js',
];

const NEEDLE = "document.currentScript && document.currentScript.src || new URL('indigoWorker.js', document.baseURI).href";
const REPLACEMENT = "typeof document !== 'undefined' && document.currentScript && document.currentScript.src || (typeof document !== 'undefined' && typeof document.baseURI === 'string' && document.baseURI) || (typeof self !== 'undefined' && self.location && typeof self.location.origin === 'string' && self.location.origin ? self.location.origin + '/indigoWorker.js' : '') || ''";
const WASM_URL_REGEX = /return new URL\(\"\/(indigo-ketcher-[^\"]+?\.wasm)\",\([\s\S]*?\)\)\.href/;
const wasmReplacement = (filename) =>
  `return (typeof self !== 'undefined' && self.location && typeof self.location.origin === 'string' && self.location.origin ? self.location.origin + '/${filename}' : '/${filename}')`;

const patchFile = (filePath) => {
  if (!fs.existsSync(filePath)) return { filePath, status: 'missing' };

  const text = fs.readFileSync(filePath, 'utf8');
  const match = text.match(/createBase64WorkerFactory\('([^']+)'/);
  if (!match) return { filePath, status: 'no-worker' };

  const b64 = match[1];
  const decoded = Buffer.from(b64, 'base64').toString('utf8');
  let patched = decoded;
  let changed = false;

  if (WASM_URL_REGEX.test(patched)) {
    patched = patched.replace(WASM_URL_REGEX, (_m, filename) => wasmReplacement(filename));
    changed = true;
  }

  const lineRegex = /var _scriptName = \([^;]*\);/;
  const lineMatch = patched.match(lineRegex);
  if (lineMatch) {
    const line = lineMatch[0];
    const alreadyPatched =
      line.includes('self.location.origin') ||
      (line.includes('document.baseURI') && !line.includes("new URL('indigoWorker.js', document.baseURI).href"));
    if (alreadyPatched) {
      if (changed) {
        const patchedB64 = Buffer.from(patched, 'utf8').toString('base64');
        const updated = text.replace(b64, patchedB64);
        if (updated !== text) {
          fs.writeFileSync(filePath, updated, 'utf8');
          return { filePath, status: 'patched' };
        }
      }
      return { filePath, status: 'already-patched' };
    }
    patched = patched.replace(lineRegex, `var _scriptName = (${REPLACEMENT});`);
    changed = true;
  } else if (decoded.includes(NEEDLE)) {
    patched = patched.replace(NEEDLE, REPLACEMENT);
    changed = true;
  } else {
    return { filePath, status: 'needle-missing' };
  }

  if (!changed) {
    return { filePath, status: 'no-change' };
  }
  const patchedB64 = Buffer.from(patched, 'utf8').toString('base64');
  const updated = text.replace(b64, patchedB64);

  if (updated === text) return { filePath, status: 'no-change' };

  fs.writeFileSync(filePath, updated, 'utf8');
  return { filePath, status: 'patched' };
};

const results = TARGETS.map(patchFile);
const patched = results.some((r) => r.status === 'patched');
const failures = results.filter((r) => r.status === 'needle-missing');

if (patched) {
  console.log('[patch-ketcher-worker] patched:', results.filter((r) => r.status === 'patched').map((r) => r.filePath));
}
if (failures.length) {
  console.warn('[patch-ketcher-worker] needle missing:', failures.map((r) => r.filePath));
}
