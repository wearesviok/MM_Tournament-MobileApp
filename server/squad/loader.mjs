/** Lets plain Node run the app's TypeScript: the `@/` alias and imports without an extension. */
import { existsSync, statSync } from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread } from 'node:worker_threads';

if (isMainThread) {
  register(import.meta.url);
  // The app names its pictures with require(); the server never shows them.
  globalThis.require ??= (path) => path;
}

const src = new URL('../../src/', import.meta.url);

export async function resolve(specifier, context, next) {
  let url;
  if (specifier.startsWith('@/')) url = new URL(specifier.slice(2), src);
  else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) url = new URL(specifier, context.parentURL);
  if (url) {
    const base = fileURLToPath(url);
    const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => existsSync(f) && statSync(f).isFile());
    if (hit) return { url: pathToFileURL(hit).href, shortCircuit: true, format: hit.endsWith('.ts') ? 'module-typescript' : undefined };
  }
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (!url.startsWith('file:') || !url.endsWith('.ts')) return next(url, context);
  const { readFile } = await import('node:fs/promises');
  const { stripTypeScriptTypes } = await import('node:module');
  const source = await readFile(fileURLToPath(url), 'utf8');
  return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(source, { mode: 'transform' }) };
}
