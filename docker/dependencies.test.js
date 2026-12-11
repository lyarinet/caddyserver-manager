const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const AdmZip = require('../CaddyServer-backend/node_modules/adm-zip');

test('upgraded adm-zip preserves the certificate-export API', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'manager-zip-'));
    try {
        const pem = '-----BEGIN CERTIFICATE-----\ntest-fixture\n-----END CERTIFICATE-----\n';
        const file = path.join(dir, 'site.crt');
        fs.writeFileSync(file, pem);
        const zip = new AdmZip();
        zip.addLocalFile(file);
        const restored = new AdmZip(zip.toBuffer());
        assert.deepEqual(restored.getEntries().map(entry => entry.entryName), ['site.crt']);
        assert.equal(restored.readAsText('site.crt'), pem);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
