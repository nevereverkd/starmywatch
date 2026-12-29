import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { audit } from './audit.ts';
import { plugins } from './registry.ts';

const [repository, selection, branch] = process.argv.slice(2);
const match = /^(?:https:\/\/github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(repository ?? '');
if (!match || match[1].split('/').some(part => part === '.' || part === '..')) {
  throw new Error('Enter a GitHub repository as owner/repo or an HTTPS GitHub URL.');
}
const requested = selection?.split(',') ?? [];
const enabledScopes = plugins.map(plugin => plugin.manifest.id).filter(id => requested.includes(id));
if (!enabledScopes.length || enabledScopes.length !== new Set(requested).size) {
  throw new Error('Select at least one supported audit plugin.');
}
const root = await mkdtemp(join(tmpdir(), 'starmy-audit-'));
try {
  const checkout = join(root, 'checkout');
  await promisify(execFile)('git', [
    '-c', 'credential.helper=', '-c', 'credential.https://github.com.helper=osxkeychain',
    '-c', 'core.hooksPath=/dev/null',
    'clone', '--quiet', '--depth=1', '--single-branch',
    ...(branch ? ['--branch', branch] : []), '--',
    `https://github.com/${match[1]}.git`, checkout,
  ], {
    timeout: 45000,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
  });
  const report = await audit(checkout, {
    workDir: join(root, 'report'), enabledScopes, allowRegistry: false,
    signal: AbortSignal.timeout(60000),
  });
  console.log(JSON.stringify({ ...report, project: match[1] }));
} finally {
  await rm(root, { recursive: true, force: true });
}
