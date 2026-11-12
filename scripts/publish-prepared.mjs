import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Called only after approval. It publishes the prepared version without another bump. */
export function publishPrepared(directory = process.cwd(), git = args => execFileSync('git', args, { cwd: directory, encoding: 'utf8' }).trim()) {
  const manifest = JSON.parse(readFileSync(resolve(directory, 'manifest.json'), 'utf8'));
  const pkg = JSON.parse(readFileSync(resolve(directory, 'package.json'), 'utf8'));
  const theme = readFileSync(resolve(directory, 'theme.css'), 'utf8');
  const version = manifest.version;
  if (!/^\d+\.\d+\.\d+$/.test(version) || pkg.version !== version || !theme.includes(` * Version: ${version}\n`)) throw new Error('Prepared release version files differ.');
  if (git(['status', '--porcelain'])) throw new Error('Commit and verify the prepared release before publishing.');
  const head = git(['rev-parse', 'HEAD']);
  let tagged;
  try { tagged = git(['rev-parse', '--verify', `refs/tags/${version}`]); } catch { tagged = undefined; }
  if (tagged && tagged !== head) throw new Error('This release tag belongs to a different commit.');
  if (!tagged) git(['tag', version]);
  git(['push', 'origin', `refs/tags/${version}`]);
  return { version, commit: head };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(publishPrepared()));
}
