import fs from 'node:fs/promises';
import path from 'node:path';

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.aistudio',
  '.vite',
  '__pycache__',
  '.pytest_cache',
]);

const EXCLUDED_PATHS = new Set([
  'public/assets',
  'server/data/fincore-store.json',
]);

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.woff',
  '.woff2',
  '.zip',
  '.gz',
  '.pdf',
]);

function isSafeToExport(relativePath: string, entryName: string): boolean {
  if (EXCLUDED_DIRS.has(entryName)) {
    return false;
  }
  if (entryName.startsWith('.env') && entryName !== '.env.example') {
    return false;
  }
  for (const blocked of EXCLUDED_PATHS) {
    if (relativePath === blocked || relativePath.startsWith(`${blocked}/`)) {
      return false;
    }
  }
  return true;
}

export async function collectProjectBundle(
  projectRoot: string,
): Promise<Array<{path: string; content: string}>> {
  const root = path.resolve(projectRoot);
  const collected: Array<{path: string; content: string}> = [];

  async function walk(dir: string): Promise<void> {
    const entries = await fs.readdir(dir, {withFileTypes: true});
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const resolved = path.resolve(fullPath);
      if (resolved !== root && !resolved.startsWith(root + path.sep)) {
        continue;
      }
      const relativePath = path.relative(root, resolved).split(path.sep).join('/');
      if (!isSafeToExport(relativePath, entry.name)) {
        continue;
      }

      if (entry.isDirectory()) {
        await walk(resolved);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (BINARY_EXTENSIONS.has(ext)) {
          continue;
        }
        const stat = await fs.stat(resolved);
        if (stat.size > 512 * 1024) {
          continue;
        }
        const content = await fs.readFile(resolved, 'utf8');
        collected.push({path: relativePath, content});
      }
    }
  }

  await walk(root);
  return collected.sort((a, b) => a.path.localeCompare(b.path));
}
