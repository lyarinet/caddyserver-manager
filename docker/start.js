const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

function validateEnvironment(env) {
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
        throw new Error('JWT_SECRET must contain at least 32 characters');
    }
    if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 12) {
        throw new Error('ADMIN_PASSWORD must contain at least 12 characters');
    }
}

function start() {
    validateEnvironment(process.env);
    process.umask(0o077);
    for (const dir of ['/data', '/config', '/srv']) fs.mkdirSync(dir, { recursive: true });
    const autosave = path.join(process.env.XDG_CONFIG_HOME, 'caddy', 'autosave.json');
    const resume = fs.existsSync(autosave);
    const children = new Set();
    let stopping = false;
    let exitCode = 0;
    let timer;

    const shutdown = (code = 0) => {
        if (stopping) return;
        stopping = true;
        exitCode = code;
        for (const child of children) child.kill('SIGTERM');
        timer = setTimeout(() => {
            for (const child of children) child.kill('SIGKILL');
        }, 15000);
        timer.unref();
        if (!children.size) process.exit(exitCode);
    };

    const launch = (command, args, env = process.env) => {
        const child = spawn(command, args, { stdio: 'inherit', env });
        children.add(child);
        child.on('error', (err) => {
            console.error(`[container] ${command}: ${err.message}`);
            shutdown(1);
        });
        // close also fires when spawning fails, unlike exit.
        child.on('close', (code, signal) => {
            children.delete(child);
            if (!stopping) {
                console.error(`[container] ${command} exited (${signal || code}); stopping container`);
                shutdown(1);
            }
            if (!children.size) {
                clearTimeout(timer);
                process.exit(exitCode);
            }
        });
    };

    process.on('SIGTERM', () => shutdown());
    process.on('SIGINT', () => shutdown());
    // Resume API-managed JSON on subsequent starts; use the clean seed only once.
    launch('caddy', resume ? ['run', '--resume'] : ['run', '--config', '/app/docker/caddy.json']);
    launch(process.execPath, ['/app/CaddyServer-backend/server.js'], {
        ...process.env,
        CADDY_SKIP_INITIAL_SYNC: String(resume)
    });
}

if (require.main === module) {
    try { start(); } catch (err) { console.error(`[container] ${err.message}`); process.exit(1); }
}
module.exports = { validateEnvironment };
