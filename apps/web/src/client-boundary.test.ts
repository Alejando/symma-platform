import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';

const SOURCE_ROOT = __dirname;
const MODULE_EXTENSIONS = ['.ts', '.tsx', '/index.ts', '/index.tsx'];
const NAMED_IMPORT = /import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g;
const COMPONENT_NAME = /^[A-Z][A-Za-z0-9]*$/;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
  });
}

function isClientModule(path: string): boolean {
  return /^\s*['"]use client['"]/.test(readFileSync(path, 'utf8'));
}

function resolveLocalModule(specifier: string, importer: string): string | null {
  const base = specifier.startsWith('@/')
    ? join(SOURCE_ROOT, specifier.slice(2))
    : specifier.startsWith('.')
      ? resolve(dirname(importer), specifier)
      : null;
  if (!base) return null;
  return MODULE_EXTENSIONS.map((extension) => base + extension).find(existsSync) ?? null;
}

function importedValueNames(clause: string): string[] {
  return clause
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name && !name.startsWith('type '))
    .map((name) => name.split(/\s+as\s+/)[0]);
}

function isComponentName(name: string): boolean {
  return COMPONENT_NAME.test(name) && /[a-z]/.test(name);
}

function nonComponentImportsFromClientModules(file: string): string[] {
  const violations: string[] = [];
  for (const [, typeOnly, clause, specifier] of readFileSync(file, 'utf8').matchAll(NAMED_IMPORT)) {
    if (typeOnly) continue;
    const target = resolveLocalModule(specifier, file);
    if (!target || !isClientModule(target)) continue;
    for (const name of importedValueNames(clause)) {
      if (!isComponentName(name)) violations.push(`${relative(SOURCE_ROOT, file)} imports ${name} from ${specifier}`);
    }
  }
  return violations;
}

describe('server/client module boundary', () => {
  it('server modules import only components from client modules, since any other value arrives as a client reference', () => {
    const serverModules = sourceFiles(SOURCE_ROOT).filter((file) => !isClientModule(file));

    expect(serverModules.flatMap(nonComponentImportsFromClientModules)).toEqual([]);
  });
});
