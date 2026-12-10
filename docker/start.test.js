const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateEnvironment } = require('./start');

test('container refuses missing or weak bootstrap secrets', () => {
    for (const env of [{}, { JWT_SECRET: 'short' }, { JWT_SECRET: 'x'.repeat(32) },
        { JWT_SECRET: 'x'.repeat(32), ADMIN_PASSWORD: 'short' }]) {
        assert.throws(() => validateEnvironment(env));
    }
    assert.doesNotThrow(() => validateEnvironment({
        JWT_SECRET: 'x'.repeat(32), ADMIN_PASSWORD: 'a-strong-password'
    }));
});
