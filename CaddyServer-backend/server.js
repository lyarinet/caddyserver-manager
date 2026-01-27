const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 4000;
const CADDY_ADMIN_API = process.env.CADDY_ADMIN_API || 'http://localhost:2019';

app.use(cors());
app.use(express.json());

// Helper to stringify/parse tags and JSON
const serialize = (obj) => {
    const newObj = { ...obj };
    if (newObj.tags && Array.isArray(newObj.tags)) newObj.tags = JSON.stringify(newObj.tags);
    if (newObj.content && typeof newObj.content === 'object') newObj.content = JSON.stringify(newObj.content);
    if (newObj.details && typeof newObj.details === 'object') newObj.details = JSON.stringify(newObj.details);
    return newObj;
};

const deserialize = (row) => {
    if (!row) return row;
    if (row.tags) {
        try { row.tags = JSON.parse(row.tags); } catch (e) { row.tags = []; }
    }
    if (row.content) {
        try { row.content = JSON.parse(row.content); } catch (e) { row.content = {}; }
    }
    if (row.details) {
        try { row.details = JSON.parse(row.details); } catch (e) { row.details = {}; }
    }
    // Convert SQLite 1/0 to boolean
    if (row.requiresAuth !== undefined) row.requiresAuth = !!row.requiresAuth;
    if (row.isActive !== undefined) row.isActive = !!row.isActive;
    if (row.pullConfig !== undefined) row.pullConfig = !!row.pullConfig;
    if (row.ssl !== undefined) row.ssl = !!row.ssl;

    // Ensure id is string for React
    if (row.id) row.id = row.id.toString();
    return row;
};

const syncDomainsWithCaddy = async () => {
    return new Promise((resolve, reject) => {
        db.all('SELECT * FROM domains', [], async (err, rows) => {
            if (err) return reject(err);

            const domains = rows.map(deserialize);
            const routes = domains.map(d => ({
                match: [{ host: [d.host] }],
                handle: [{
                    handler: "reverse_proxy",
                    upstreams: [{ dial: d.upstream }]
                }]
            }));

            try {
                // DELETE old routes and POST new ones to avoid 409 Conflict
                // Caddy's API can be picky about PUT/POST on existing keys in some environments
                try {
                    await axios.delete(`${CADDY_ADMIN_API}/config/apps/http/servers/srv0/routes`, { timeout: 2000 });
                } catch (e) {
                    // Ignore 404 if routes didn't exist
                }

                await axios.post(`${CADDY_ADMIN_API}/config/apps/http/servers/srv0/routes`, routes, {
                    headers: { 'Content-Type': 'application/json' },
                    timeout: 5000
                });

                // Also ensure srv0 is listening on both 80 and 443 for automatic HTTPS
                try {
                    await axios.delete(`${CADDY_ADMIN_API}/config/apps/http/servers/srv0/listen`, { timeout: 2000 });
                } catch (e) { }

                await axios.post(`${CADDY_ADMIN_API}/config/apps/http/servers/srv0/listen`, [":80", ":443"], {
                    headers: { 'Content-Type': 'application/json' },
                    timeout: 2000
                });

                // Configure TLS to use Internal Issuer for local development domains
                // This prevents Caddy from failing on domains like 'mycaddyserver.com' that point to private IPs
                const tlsConfig = {
                    automation: {
                        policies: [{
                            subjects: domains.map(d => d.host),
                            issuers: [{ module: "internal" }]
                        }]
                    }
                };

                try {
                    await axios.post(`${CADDY_ADMIN_API}/config/apps/tls`, tlsConfig, {
                        headers: { 'Content-Type': 'application/json' },
                        timeout: 2000
                    });
                } catch (e) {
                    console.error('[SYNC] Failed to configure TLS:', e.message);
                }

                console.log(`[SYNC] Successfully synced ${routes.length} domains and configured ports/TLS to Caddy.`);
                resolve();
            } catch (error) {
                console.error('[SYNC] Failed to sync with Caddy:', error.response?.data || error.message);
                reject(error);
            }
        });
    });
};

// --- Health Check ---
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// --- Servers ---
app.get('/api/servers', (req, res) => {
    db.all('SELECT * FROM servers', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(deserialize));
    });
});

app.post('/api/servers', (req, res) => {
    const s = serialize(req.body);
    const query = `INSERT INTO servers 
    (name, description, tags, apiUrl, apiPort, apiPath, requiresAuth, isActive, pullConfig, status, type) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    const params = [
        s.name, s.description || '', s.tags || '[]', s.apiUrl, s.apiPort, s.apiPath || '/config/',
        s.requiresAuth ? 1 : 0, s.isActive ? 1 : 0, s.pullConfig ? 1 : 0, s.status || 'online', s.type || 'managed'
    ];

    db.run(query, params, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        db.get('SELECT * FROM servers WHERE id = ?', [this.lastID], (err, row) => {
            res.json(deserialize(row));
        });
    });
});

app.put('/api/servers/:id', (req, res) => {
    const s = serialize(req.body);
    const query = `UPDATE servers SET 
    name = ?, description = ?, tags = ?, apiUrl = ?, apiPort = ?, apiPath = ?, 
    requiresAuth = ?, isActive = ?, pullConfig = ?, status = ?, type = ? 
    WHERE id = ?`;
    const params = [
        s.name, s.description, s.tags, s.apiUrl, s.apiPort, s.apiPath,
        s.requiresAuth ? 1 : 0, s.isActive ? 1 : 0, s.pullConfig ? 1 : 0, s.status, s.type,
        req.params.id
    ];

    db.run(query, params, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        db.get('SELECT * FROM servers WHERE id = ?', [req.params.id], (err, row) => {
            res.json(deserialize(row));
        });
    });
});

app.delete('/api/servers/:id', (req, res) => {
    db.run('DELETE FROM servers WHERE id = ?', req.params.id, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.post('/api/servers/:serverId/apply/:configId', async (req, res) => {
    const { serverId, configId } = req.params;

    db.get('SELECT * FROM servers WHERE id = ?', [serverId], (err, server) => {
        if (err || !server) return res.status(404).json({ error: 'Server not found' });

        db.get('SELECT * FROM configs WHERE id = ?', [configId], async (err, config) => {
            if (err || !config) return res.status(404).json({ error: 'Configuration not found' });

            const s = deserialize(server);
            const c = deserialize(config);

            const targetUrl = `${s.apiUrl}:${s.apiPort}/load`;

            try {
                const response = await axios.post(targetUrl, c.content, {
                    headers: { 'Content-Type': 'application/json' },
                    timeout: 5000
                });

                // Log the action
                db.run('INSERT INTO logs (user, action, details) VALUES (?, ?, ?)',
                    ['admin', 'APPLY_CONFIG', JSON.stringify({ server: s.name, config: c.name, status: response.status })]);

                res.json({ message: 'Configuration applied successfully', status: response.status });
            } catch (error) {
                console.error('[APPLY_ERROR] Failed to apply config:', error.message, error.response?.data);
                res.status(500).json({
                    error: 'Failed to apply configuration to remote server',
                    details: error.response?.data || error.message
                });
            }
        });
    });
});


// --- Logs ---
app.get('/api/logs', (req, res) => {
    db.all('SELECT * FROM logs ORDER BY timestamp DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(deserialize));
    });
});

app.post('/api/logs', (req, res) => {
    const { user, action, details } = req.body;
    db.run('INSERT INTO logs (user, action, details) VALUES (?, ?, ?)', [user, action, JSON.stringify(details)], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: this.lastID.toString() });
    });
});

// --- Configurations ---
app.get('/api/configs', (req, res) => {
    db.all('SELECT * FROM configs', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(deserialize));
    });
});

app.post('/api/configs', (req, res) => {
    const c = serialize(req.body);
    db.run('INSERT INTO configs (name, description, version, tags, content, status) VALUES (?, ?, ?, ?, ?, ?)',
        [c.name, c.description || '', c.version || '1.0', c.tags || '[]', c.content || '{}', c.status || 'draft'],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            db.get('SELECT * FROM configs WHERE id = ?', [this.lastID], (err, row) => {
                res.json(deserialize(row));
            });
        });
});

app.delete('/api/configs/:id', (req, res) => {
    db.run('DELETE FROM configs WHERE id = ?', req.params.id, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// --- Domains ---
app.get('/api/domains', (req, res) => {
    db.all('SELECT * FROM domains', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(deserialize));
    });
});

app.post('/api/domains', (req, res) => {
    const d = req.body;
    db.run('INSERT INTO domains (host, upstream, ssl, type, status) VALUES (?, ?, ?, ?, ?)',
        [d.host, d.upstream, d.ssl ? 1 : 0, d.type || 'proxy', d.status || 'active'],
        async function (err) {
            if (err) return res.status(500).json({ error: err.message });
            try { await syncDomainsWithCaddy(); } catch (e) { } // best effort
            db.get('SELECT * FROM domains WHERE id = ?', [this.lastID], (err, row) => {
                res.json(deserialize(row));
            });
        });
});

app.delete('/api/domains/:id', (req, res) => {
    db.run('DELETE FROM domains WHERE id = ?', req.params.id, async function (err) {
        if (err) return res.status(500).json({ error: err.message });
        try { await syncDomainsWithCaddy(); } catch (e) { }
        res.json({ success: true });
    });
});

app.post('/api/domains/:id/toggle-ssl', (req, res) => {
    db.run('UPDATE domains SET ssl = 1 - ssl WHERE id = ?', req.params.id, async function (err) {
        if (err) return res.status(500).json({ error: err.message });
        try { await syncDomainsWithCaddy(); } catch (e) { }
        res.json({ success: true });
    });
});

app.put('/api/domains/:id', (req, res) => {
    const d = req.body;
    db.run('UPDATE domains SET host = ?, upstream = ?, type = ?, ssl = ? WHERE id = ?',
        [d.host, d.upstream, d.type || 'proxy', d.ssl ? 1 : 0, req.params.id],
        async function (err) {
            if (err) return res.status(500).json({ error: err.message });
            try { await syncDomainsWithCaddy(); } catch (e) { }
            res.json({ success: true });
        });
});

// --- Caddy Admin API Proxy (Generic Nested Paths) ---
app.all(/^\/api\/caddy\/config\/(.*)/, async (req, res) => {
    const configPath = req.params[0] || '';
    const targetUrl = `${CADDY_ADMIN_API}/config/${configPath}`;
    console.log(`[PROXY] ${req.method} ${req.url} -> ${targetUrl}`);

    try {
        let response;
        const config = {
            headers: { 'Content-Type': 'application/json' },
            timeout: 5000
        };

        switch (req.method) {
            case 'GET':
                response = await axios.get(targetUrl, config);
                break;
            case 'POST':
                response = await axios.post(targetUrl, req.body, config);
                break;
            case 'PUT':
                response = await axios.put(targetUrl, req.body, config);
                break;
            case 'PATCH':
                response = await axios.patch(targetUrl, req.body, config);
                break;
            case 'DELETE':
                response = await axios.delete(targetUrl, config);
                break;
            default:
                return res.status(405).json({ error: 'Method not allowed' });
        }
        res.status(response.status).json(response.data);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: `Failed to proxy ${req.method} to Caddy Admin API`,
            details: error.response?.data || error.message
        });
    }
});

app.all(/^\/api\/caddy\/pki\/(.*)/, async (req, res) => {
    const pkiPath = req.params[0] || '';
    const targetUrl = `${CADDY_ADMIN_API}/pki/${pkiPath}`;
    console.log(`[PROXY] ${req.method} ${req.url} -> ${targetUrl}`);

    try {
        const response = await axios({
            method: req.method,
            url: targetUrl,
            data: req.body,
            headers: { 'Content-Type': 'application/json' },
            timeout: 5000
        });
        res.status(response.status).json(response.data);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: `Failed to proxy PKI request to Caddy`,
            details: error.response?.data || error.message
        });
    }
});

app.post('/api/caddy/load', async (req, res) => {
    // ...
});

app.post('/api/caddy/load-caddyfile', async (req, res) => {
    const { caddyfile } = req.body;
    if (!caddyfile) return res.status(400).json({ error: 'Caddyfile content is required' });

    try {
        // 1. Adapt Caddyfile to JSON
        const adaptRes = await axios.post(`${CADDY_ADMIN_API}/adapt`, caddyfile, {
            headers: { 'Content-Type': 'text/caddyfile' }
        });

        // 2. Load the adapted JSON into Caddy
        const loadRes = await axios.post(`${CADDY_ADMIN_API}/load`, adaptRes.data, {
            headers: { 'Content-Type': 'application/json' }
        });

        res.json({
            message: 'Caddyfile adapted and loaded successfully',
            adaptedConfig: adaptRes.data,
            status: loadRes.status
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to adapt or load Caddyfile',
            details: error.response?.data || error.message
        });
    }
});

app.post('/api/caddy/adapt', async (req, res) => {
    try {
        const contentType = req.headers['content-type'] || 'text/caddyfile';
        const response = await axios.post(`${CADDY_ADMIN_API}/adapt`, req.body, {
            headers: { 'Content-Type': contentType },
            timeout: 5000
        });
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to adapt configuration', details: error.message });
    }
});

// =============== CADDY BEST PRACTICES ENDPOINTS ===============

// GET Caddy version and info
app.get('/api/caddy/version', async (req, res) => {
    try {
        const response = await axios.get(`${CADDY_ADMIN_API}/version`, { timeout: 5000 });
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch Caddy version', details: error.message });
    }
});

// GET Caddy metrics and stats
app.get('/api/caddy/metrics', async (req, res) => {
    try {
        const response = await axios.get(`${CADDY_ADMIN_API}/metrics`, { timeout: 5000 });
        // Parse Prometheus format metrics
        const lines = response.data.split('\n');
        const metrics = {
            http_requests_total: 0,
            http_request_duration_seconds: {},
            http_connections_total: 0
        };
        
        lines.forEach(line => {
            if (line.startsWith('caddy_http_requests_total')) {
                const match = line.match(/caddy_http_requests_total\{[^}]*\}\s+(\d+)/);
                if (match) metrics.http_requests_total += parseInt(match[1]);
            }
            if (line.startsWith('caddy_http_connections_total')) {
                const match = line.match(/caddy_http_connections_total\{[^}]*\}\s+(\d+)/);
                if (match) metrics.http_connections_total += parseInt(match[1]);
            }
        });
        
        res.json(metrics);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch metrics', details: error.message });
    }
});

// GET Caddy configuration
app.get('/api/caddy/config/full', async (req, res) => {
    try {
        const response = await axios.get(`${CADDY_ADMIN_API}/config/`, { timeout: 5000 });
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch Caddy config', details: error.message });
    }
});

// GET Caddy TLS certificates
app.get('/api/caddy/certificates', async (req, res) => {
    try {
        const response = await axios.get(`${CADDY_ADMIN_API}/config/apps/tls/certificates`, { timeout: 5000 });
        res.json(response.data || []);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch certificates', details: error.message });
    }
});

// GET Caddy plugins/modules info
app.get('/api/caddy/plugins', async (req, res) => {
    try {
        const versionResp = await axios.get(`${CADDY_ADMIN_API}/version`, { timeout: 5000 });
        // Return information about Caddy's built-in modules
        const plugins = {
            http_handlers: [
                'reverse_proxy',
                'static_response',
                'file_server',
                'rewrite',
                'uri',
                'header',
                'request_body',
                'encode',
                'templates',
                'authenticate'
            ],
            http_matchers: [
                'host',
                'path',
                'method',
                'query',
                'header',
                'path_regexp',
                'file'
            ],
            tls_issuers: [
                'acme',
                'internal'
            ],
            modules: versionResp.data || {}
        };
        res.json(plugins);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch plugin info', details: error.message });
    }
});

// GET Caddy TLS automation policies
app.get('/api/caddy/tls/automation', async (req, res) => {
    try {
        const response = await axios.get(`${CADDY_ADMIN_API}/config/apps/tls/automation`, { timeout: 5000 });
        res.json(response.data || { policies: [] });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch TLS policies', details: error.message });
    }
});

// POST new TLS automation policy
app.post('/api/caddy/tls/automation', async (req, res) => {
    try {
        const { subjects, issuer } = req.body;
        if (!subjects || !Array.isArray(subjects)) {
            return res.status(400).json({ error: 'subjects must be an array' });
        }
        
        const policy = {
            subjects,
            issuers: [{ module: issuer || 'acme' }]
        };
        
        const response = await axios.post(
            `${CADDY_ADMIN_API}/config/apps/tls/automation/policies`,
            policy,
            { headers: { 'Content-Type': 'application/json' }, timeout: 5000 }
        );
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create TLS policy', details: error.message });
    }
});

// GET HTTP server routes
app.get('/api/caddy/routes', async (req, res) => {
    try {
        const response = await axios.get(`${CADDY_ADMIN_API}/config/apps/http/servers/srv0/routes`, { timeout: 5000 });
        res.json(response.data || []);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch routes', details: error.message });
    }
});

// POST new HTTP route
app.post('/api/caddy/routes', async (req, res) => {
    try {
        const route = req.body;
        const response = await axios.post(
            `${CADDY_ADMIN_API}/config/apps/http/servers/srv0/routes`,
            route,
            { headers: { 'Content-Type': 'application/json' }, timeout: 5000 }
        );
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create route', details: error.message });
    }
});

// GET Caddy logs
app.get('/api/caddy/logs', async (req, res) => {
    try {
        const response = await axios.get(`${CADDY_ADMIN_API}/config/logging`, { timeout: 5000 });
        res.json(response.data || { logs: {} });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch logging config', details: error.message });
    }
});

// GET Caddy health (endpoint already exists as /api/health, but also provide Caddy-specific)
app.get('/api/caddy/health', async (req, res) => {
    try {
        const versionResp = await axios.get(`${CADDY_ADMIN_API}/version`, { timeout: 2000 });
        const configResp = await axios.get(`${CADDY_ADMIN_API}/config`, { timeout: 2000 });
        
        res.json({
            status: 'ok',
            version: versionResp.data,
            config_loaded: !!configResp.data,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({ 
            status: 'error', 
            message: 'Caddy is not responding',
            timestamp: new Date().toISOString()
        });
    }
});

// =============== LOAD BALANCING ENDPOINTS ===============

// GET configured upstreams (from domains)
app.get('/api/upstreams', (req, res) => {
    db.all(`
        SELECT DISTINCT upstream, COUNT(*) as domain_count 
        FROM domains 
        GROUP BY upstream
    `, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(deserialize));
    });
});

// POST new upstream configuration
app.post('/api/upstreams', express.json(), (req, res) => {
    const { upstream, description } = req.body;
    if (!upstream) return res.status(400).json({ error: 'upstream is required' });
    
    // Just document that upstreams are defined via domains
    res.status(201).json({
        message: 'Upstreams are managed through domain definitions',
        upstream,
        description
    });
});

// =============== LOAD BALANCING POLICIES ===============

app.get('/api/caddy/policies', (req, res) => {
    res.json({
        policies: [
            { name: 'random_choice', description: 'Random upstream selection' },
            { name: 'least_conn', description: 'Upstream with least connections' },
            { name: 'round_robin', description: 'Rotational selection (default)' },
            { name: 'least_request', description: 'Upstream with least requests' },
            { name: 'uri_hash', description: 'Consistent hash based on request URI' },
            { name: 'header', description: 'Hash based on request header value' },
            { name: 'url_hash', description: 'Hash based on request URL' }
        ],
        current_policy: 'least_conn'
    });
});

app.listen(PORT, () => {
    console.log(`Backend Middleware running on http://localhost:${PORT}`);
    console.log('Connected to SQLite database.');
    // Attempt to sync domains to Caddy on startup (non-blocking)
    // This is optional - Caddy may not be running yet
    setTimeout(() => {
        syncDomainsWithCaddy().catch(err => {
            console.warn('[SYNC] Caddy sync failed (this is OK if Caddy is not running):', err.message);
        });
    }, 2000);
});
