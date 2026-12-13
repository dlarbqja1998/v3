import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { resolve } from 'node:path';

const probe = createServer();
await new Promise((done) => probe.listen(0, '127.0.0.1', done));
const port = probe.address().port;
await new Promise((done) => probe.close(done));
const secret = randomBytes(32).toString('hex');
const hubUrl = 'http://127.0.0.1:' + port;
const options = { stdio: 'inherit', windowsHide: true };
const hub = spawn(
	process.execPath,
	[
		resolve('node_modules/wrangler/bin/wrangler.js'),
		'dev',
		'--local',
		'--config',
		'worker/wrangler.chat-local.jsonc',
		'--ip',
		'127.0.0.1',
		'--port',
		String(port),
		'--var',
		'CHAT_HUB_SECRET:' + secret
	],
	{ ...options, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }
);
const app = spawn(
	process.execPath,
	[resolve('node_modules/vite/bin/vite.js'), 'dev', '--host', '127.0.0.1', ...process.argv.slice(2)],
	{
		...options,
		env: { ...process.env, CHAT_LOCAL_DEMO: '1', CHAT_HUB_SECRET: secret, CHAT_HUB_URL: hubUrl }
	}
);
let stopping = false;
function stop(code) {
	if (stopping) return;
	stopping = true;
	hub.kill();
	app.kill();
	process.exitCode = code ?? 0;
}
hub.on('exit', stop);
app.on('exit', stop);
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
