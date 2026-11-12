import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bumpVersion } from './version-transaction.mjs';

export function prepareRelease(directory = process.cwd(), version) {
  const pkg = JSON.parse(readFileSync(resolve(directory, 'package.json'), 'utf8'));
  const manifest = JSON.parse(readFileSync(resolve(directory, 'manifest.json'), 'utf8'));
  if (pkg.version !== manifest.version) throw new Error('Package and manifest versions differ; review them before preparation.');
  if (!version) {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
    if (!match) throw new Error('Invalid package version');
    version = `${match[1]}.${match[2]}.${Number(match[3]) + 1}`;
  }
  bumpVersion(version, directory);
  return { version, publication: 'not started', tag: 'not created' };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && (args[0] !== '--version' || args.length !== 2)) throw new Error('Usage: prepare-release.mjs [--version X.Y.Z]');
  console.log(JSON.stringify(prepareRelease(process.cwd(), args[1])));
}
