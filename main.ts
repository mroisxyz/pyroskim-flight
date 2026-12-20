// PYROSKIM entry packager for make.fun best-flight-game-20261220-1200 (Node 22+ stdlib only).
// Deterministically copies static game/ and screenshots/ from the repository root into
// MAKEFUN_OUTPUT_DIR (or /output inside the grader sandbox) with world-readable permissions,
// then generates /output/dossier.json via the unchanged vendored makefun-game library.

import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const SAFE_ENTRY_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function sortCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function ensurePublicDir(targetDir: string): void {
  mkdirSync(targetDir, { recursive: true, mode: 0o755 });
  try {
    chmodSync(targetDir, 0o755);
  } catch {
    // Ignore on platforms or mountpoints where chmod is not permitted.
  }
}

function copyTreeDeterministic(sourceDir: string, destDir: string): { files: number; bytes: number } {
  ensurePublicDir(destDir);
  let files = 0;
  let bytes = 0;
  const entries = readdirSync(sourceDir, { withFileTypes: true }).sort((a, b) => sortCodeUnit(a.name, b.name));

  for (const entry of entries) {
    if (entry.name.startsWith('.') || !SAFE_ENTRY_NAME.test(entry.name)) {
      continue;
    }
    const srcPath = join(sourceDir, entry.name);
    const dstPath = join(destDir, entry.name);
    const stats = lstatSync(srcPath);

    if (stats.isDirectory()) {
      const sub = copyTreeDeterministic(srcPath, dstPath);
      files += sub.files;
      bytes += sub.bytes;
    } else if (stats.isFile()) {
      const data = readFileSync(srcPath);
      writeFileSync(dstPath, data, { mode: 0o644 });
      try {
        chmodSync(dstPath, 0o644);
      } catch {
        // Ignore on Windows.
      }
      files += 1;
      bytes += data.byteLength;
    }
  }
  return { files, bytes };
}

function runPackager(): void {
  const repoRoot = fileURLToPath(new URL('.', import.meta.url));
  const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const sourceGame = join(repoRoot, 'game');
  const sourceShots = join(repoRoot, 'screenshots');

  if (!existsSync(sourceGame)) {
    console.error('pyroskim main.ts: missing game/ directory beside main.ts');
    process.exitCode = 1;
    return;
  }

  mkdirSync(outputRoot, { recursive: true });
  copyTreeDeterministic(sourceGame, join(outputRoot, 'game'));

  const destShots = join(outputRoot, 'screenshots');
  ensurePublicDir(destShots);
  if (existsSync(sourceShots)) {
    copyTreeDeterministic(sourceShots, destShots);
  }

  try {
    const dossierBytes = buildDossier(outputRoot, DOSSIER_CAPS);
    const dossierPath = join(outputRoot, 'dossier.json');
    writeFileSync(dossierPath, dossierBytes, { mode: 0o644 });
    try {
      chmodSync(dossierPath, 0o644);
    } catch {
      // Ignore on Windows.
    }
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`pyroskim main.ts: dossier validation failed (${err.limit ?? 'input'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

runPackager();
