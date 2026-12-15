#!/usr/bin/env node

// Cross-platform development script for vis-2 widgets (Linux, macOS, Windows)
// No HMR - Module Federation doesn't support it
// Workflow: Edit → Auto-build → vis-2 restart → Browser refresh

const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PROJECT_ROOT = path.join(__dirname, '..');
const WIDGETS_DIR = path.join(PROJECT_ROOT, 'src-widgets');
const PROFILE_DIR = path.join(PROJECT_ROOT, '.dev-server', 'default');

// dev-server 0.9.x crashes for widget-only adapters (no "main" in package.json)
const DEV_SERVER = '@iobroker/dev-server@0.8.0';

const isWindows = process.platform === 'win32';
const children = [];

function runDevServer(args, options = {}) {
    // npx is a .cmd on Windows, which can only be started through a shell
    const child = spawn('npx', ['-y', DEV_SERVER, ...args], {
        cwd: PROJECT_ROOT,
        shell: isWindows,
        stdio: ['pipe', 'inherit', 'inherit'],
        ...options,
    });
    // dev-server asks "Would you like to exit and update?" when a newer version exists: answer no
    child.stdin.end('n\n');
    return child;
}

function start(name, command, args, cwd) {
    const child = spawn(command, args, { cwd, stdio: 'inherit' });
    child.on('exit', code => console.log(`ℹ️  ${name} exited (${code})`));
    children.push(child);
    return child;
}

function stopAll() {
    console.log('\n🛑 Stopping...');
    for (const child of children) {
        if (child.exitCode !== null || !child.pid) {
            continue;
        }
        if (isWindows) {
            // kill the whole process tree (npx → node → js-controller → adapters)
            spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
        } else {
            child.kill('SIGTERM');
        }
    }
    process.exit(0);
}

process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

async function main() {
    console.log('🚀 Starting vis-2 Widget Development Environment\n');

    if (!fs.existsSync(PROFILE_DIR)) {
        console.log('⚠️  Dev-server not initialized. Running setup...');
        const setup = runDevServer(['setup']);
        const code = await new Promise(resolve => setup.on('exit', resolve));
        if (code !== 0) {
            console.error('❌ dev-server setup failed');
            process.exit(code || 1);
        }
        console.log('\n💡 Remember to add vis-2 once: npm run dev:iob -- add vis-2\n');
    }

    console.log('🌐 Starting ioBroker dev-server...');
    children.push(runDevServer(['watch', '--noStart']));

    console.log('⚡ Starting Vite build watch...');
    start(
        'vite',
        process.execPath,
        [path.join(WIDGETS_DIR, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--watch'],
        WIDGETS_DIR,
    );

    console.log('📂 Starting file sync...');
    start('watch-and-copy', process.execPath, [path.join(__dirname, 'watch-and-copy.js')], PROJECT_ROOT);

    console.log('');
    console.log('✅ Development environment running!');
    console.log('');
    console.log('📍 Admin:         http://127.0.0.1:8081');
    console.log('📍 vis-2 Editor:  http://127.0.0.1:8082/vis-2/edit.html');
    console.log('📍 vis-2 Runtime: http://127.0.0.1:8082/vis-2/?main');
    console.log('');
    console.log('💡 Workflow: edit src-widgets/src/ → wait for "vis-2 restarted" + ~20s → F5');
    console.log('Press Ctrl+C to stop');
}

main().catch(error => {
    console.error(error);
    stopAll();
});
