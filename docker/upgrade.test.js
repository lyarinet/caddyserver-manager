const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const http = require('node:http');

test('upgrade SQLite 5 image volumes to SQLite 6 without losing accounts or routes', { timeout: 240000 }, async () => {
    assert.equal(process.env.CI, 'true', 'This test owns a disposable CI Compose project; run only in CI');
    assert.ok(process.env.ADMIN_PASSWORD, 'A CI bootstrap password is required');
    const legacy = 'ghcr.io/cbmathieu/caddyserver-manager@sha256:98c3fc3d6c57cff27081c0e4a733f1236d8f4acf8f4436f267d4d1d59100c0b2';
    const env = {
        ...process.env,
        JWT_SECRET: 'ci-upgrade-only-secret-at-least-thirty-two-characters',
        ADMIN_USERNAME: 'admin',
        DASHBOARD_PORT: '18081', HTTP_PORT: '18082', HTTPS_PORT: '18444'
    };
    const compose = (args, image) => execFileSync('docker', ['compose', '-p', 'caddy-security-upgrade', ...args], {
        env: { ...env, CADDY_MANAGER_IMAGE: image }, stdio: 'inherit', timeout: 150000
    });
    const request = (url, token, body) => fetch('http://127.0.0.1:18081' + url, {
        method: body === undefined ? 'GET' : 'POST',
        // A recreate replaces the listener behind the same host port. Do not
        // reuse a pooled socket belonging to the previous container for POSTs.
        headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000)
    });
    const login = async password => {
        const r = await request('/api/auth/login', null, { username: 'admin', password });
        assert.equal(r.status, 200);
        return (await r.json()).token;
    };
    try {
        compose(['up', '-d', '--wait', '--wait-timeout', '120'], legacy);
        const token = await login(process.env.ADMIN_PASSWORD);
        const changedPassword = 'upgrade-survives-sqlite-6-change';
        assert.equal((await request('/api/auth/change-password', token, {
            currentPassword: process.env.ADMIN_PASSWORD, newPassword: changedPassword
        })).status, 200);
        assert.equal((await request('/api/domains', token, {
            host: 'upgrade.example.test', upstream: '127.0.0.1:4000', ssl: false, force_ssl: false, template: 'proxy'
        })).status, 200);
        const domains = await (await request('/api/domains', token)).json();
        const config = await (await request('/api/caddy/config/', token)).json();

        compose(['up', '-d', '--force-recreate', '--wait', '--wait-timeout', '120'], 'caddy-manager:test');
        const upgradedToken = await login(changedPassword);
        assert.equal((await request('/api/auth/login', null, { username: 'admin', password: process.env.ADMIN_PASSWORD })).status, 401);
        assert.deepEqual(await (await request('/api/domains', upgradedToken)).json(), domains);
        assert.deepEqual(await (await request('/api/caddy/config/', upgradedToken)).json(), config);
        assert.equal((await request('/api/domains', upgradedToken, {
            host: 'after-upgrade.example.test', upstream: '127.0.0.1:4000', ssl: false, force_ssl: false, template: 'proxy'
        })).status, 200);
        const routed = await new Promise((resolve, reject) => {
            const req = http.get({ hostname: '127.0.0.1', port: 18082, path: '/api/ping',
                headers: { Host: 'after-upgrade.example.test' }, timeout: 10000 }, res => {
                let body = '';
                res.setEncoding('utf8');
                res.on('data', chunk => body += chunk);
                res.on('end', () => resolve({ status: res.statusCode, body }));
            });
            req.on('error', reject);
            req.on('timeout', () => req.destroy(new Error('Route timed out')));
        });
        assert.equal(routed.status, 200, routed.body);
        assert.equal(JSON.parse(routed.body).message, 'pong');
    } finally {
        compose(['logs', '--no-color', '--tail', '100'], 'caddy-manager:test');
        compose(['down', '-v'], 'caddy-manager:test');
    }
});
