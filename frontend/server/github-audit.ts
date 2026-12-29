import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Plugin } from 'vite';

const runner = fileURLToPath(new URL('../../audit-core/src/audit/github-report.ts', import.meta.url));

export function githubAuditEndpoint(): Plugin {
  let running = false;
  return {
    name: 'starmy-local-github-audit',
    configureServer(server) {
      server.middlewares.use('/api/nightshift/github-audit', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        const fail = (status: number, message: string) => {
          res.statusCode = status;
          res.end(JSON.stringify({ message }));
        };
        if (req.method !== 'POST' || req.headers.origin !== 'http://127.0.0.1:5173' ||
            req.headers.host !== '127.0.0.1:5173') return fail(403, 'Use the local StarmyWatch workspace.');
        if (running) return fail(429, 'An audit is already running.');
        running = true;
        try {
          let text = '';
          for await (const chunk of req) {
            text += chunk;
            if (text.length > 4096) return fail(413, 'Audit request too large.');
          }
          const { repo, scopes, branch } = JSON.parse(text);
          if (typeof repo !== 'string' || !Array.isArray(scopes) ||
              scopes.some(scope => typeof scope !== 'string') || typeof branch !== 'string') {
            return fail(400, 'Provide a repository, branch preference and selected plugins.');
          }
          const { stdout } = await promisify(execFile)(process.execPath, [
            '--experimental-strip-types', runner, repo, scopes.join(','), branch,
          ], { timeout: 115000, maxBuffer: 5 * 1024 * 1024 });
          res.end(stdout);
        } catch {
          fail(502, 'Audit could not finish. Check repository access, branch and audit-core dependencies. For private repos, save your GitHub credentials in macOS Keychain.');
        } finally {
          running = false;
        }
      });
    },
  };
}
