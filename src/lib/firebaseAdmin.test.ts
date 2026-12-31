import {execFileSync} from 'node:child_process';
import {expect, it} from 'vitest';

// Vercel's functions can't require() ES modules, though Node 22 can by default. jose 6 is
// ES only, so package.json holds jwks-rsa to jose 5. Without that, every route using firebase-admin fails.
it('loads firebase-admin the way Vercel does', () => {
    const load = "for (const m of ['app', 'auth', 'firestore']) require('firebase-admin/' + m)";
    expect(() => execFileSync(process.execPath, ['--no-experimental-require-module', '-e', load], {stdio: 'pipe'})).not.toThrow();
}, 30_000);
