// Adapted test-only launcher: Obsidian-Better-Search tests/obsidian-harness.mjs.
// Lucy is a theme: it copies theme.css and manifest.json (no plugin) into a disposable vault and
// proves the copy matches the repo's files by SHA-256. No installed vault or profile is touched.
// Playwright is not a dependency of this repo: set LUCY_PLAYWRIGHT_PACKAGE to a package.json with
// Playwright installed.
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { chromium } = createRequire(process.env.LUCY_PLAYWRIGHT_PACKAGE ?? import.meta.url)('playwright');
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THEME_FILES = ['theme.css', 'manifest.json'];
const sha = value => createHash('sha256').update(value).digest('hex');

/**
 * @param {{ files: Record<string, string>, app?: object, appearance?: object }} options
 * @returns {Promise<{ page: import('playwright').Page, vault: string, directory: string, errors: string[], close(): Promise<void> }>}
 */
export async function launchObsidian({ files, app = {}, appearance = {} }) {
	const executable = process.env.OBSIDIAN_EXECUTABLE;
	if (!executable) throw new Error('Set OBSIDIAN_EXECUTABLE to the installed Obsidian executable.');
	const directory = await mkdtemp(path.join(tmpdir(), 'lucy-runtime-'));
	const profile = path.join(directory, 'profile');
	// The folder name is the vault name the sidebar shows.
	const vault = path.join(directory, 'Notebook');
	const name = JSON.parse(await readFile(path.join(REPO, 'manifest.json'), 'utf8')).name;
	const theme = path.join(vault, '.obsidian/themes', name);
	await mkdir(profile, { recursive: true });
	await mkdir(theme, { recursive: true });
	const artifactHashes = {};
	for (const file of THEME_FILES) {
		const source = await readFile(path.join(REPO, file));
		await writeFile(path.join(theme, file), source);
		artifactHashes[file] = sha(source);
		if (sha(await readFile(path.join(theme, file))) !== artifactHashes[file]) throw new Error(`Fixture artifact differs from source: ${file}`);
	}
	if (process.env.OBSIDIAN_ASAR) await writeFile(path.join(profile, path.basename(process.env.OBSIDIAN_ASAR)), await readFile(process.env.OBSIDIAN_ASAR));
	await writeFile(path.join(profile, 'obsidian.json'), JSON.stringify({ updateDisabled: true, vaults: { '0123456789abcdef': { path: vault, ts: Date.now(), open: true } } }));
	await writeFile(path.join(vault, '.obsidian/app.json'), JSON.stringify({ livePreview: true, ...app }));
	await writeFile(path.join(vault, '.obsidian/appearance.json'), JSON.stringify({ cssTheme: name, ...appearance }));
	await writeFile(path.join(vault, '.obsidian/community-plugins.json'), '[]');
	for (const [file, content] of Object.entries(files)) {
		await mkdir(path.dirname(path.join(vault, file)), { recursive: true });
		await writeFile(path.join(vault, file), content);
	}
	console.log('Disposable test vault:', vault);
	const childEnv = Object.fromEntries(['PATH','HOME','TMPDIR','LANG','LC_ALL','TZ'].filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]));
	const args = [
		`--user-data-dir=${profile}`,
		'--remote-debugging-port=0',
		'--enable-automation',
		// A hidden window must keep rendering and running timers normally.
		'--disable-renderer-backgrounding',
		'--disable-background-timer-throttling',
		'--disable-backgrounding-occluded-windows',
	];
	// On macOS, start the test app hidden and without taking focus, so it never
	// interrupts the user. LUCY_TEST_VISIBLE=1 shows it instead.
	const bundle = executable.match(/^(.*?\.app)\//u)?.[1];
	const background = process.platform === 'darwin' && bundle && !process.env.LUCY_TEST_VISIBLE;
	if (background) spawn('open', ['-g', '-j', '-n', '-a', bundle, '--args', ...args], { stdio: 'ignore', env: childEnv });
	else spawn(executable, args, { stdio: 'ignore', env: childEnv });
	let browser;
	const errors = [];
	const close = async () => {
		await browser?.close().catch(() => {});
		// Only processes started with this run's unique temporary profile:
		// never find or terminate the user's own Obsidian.
		const pids = async () => {
			try {
				const { stdout } = await promisify(execFile)('pgrep', ['-f', '--', `--user-data-dir=${profile}`]);
				return stdout.split('\n').filter(Boolean).map(Number);
			} catch { return []; }
		};
		for (const pid of await pids()) { try { process.kill(pid, 'SIGTERM'); } catch {} }
		await new Promise(resolve => setTimeout(resolve, 1500));
		for (const pid of await pids()) { try { process.kill(pid, 'SIGKILL'); } catch {} }
	};
	try {
		let port;
		for (let attempt = 0; attempt < 100; attempt++) {
			try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; } catch {}
			await new Promise(resolve => setTimeout(resolve, 100));
		}
		if (!port) throw new Error('Isolated Obsidian did not expose its test debugging port.');
		browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
		const context = browser.contexts()[0];
		const page = context.pages()[0] ?? await context.waitForEvent('page', { timeout: 20000 });
		// Prove both native profile and vault bindings before any UI action.
		const normalize=value=>path.resolve(value).replace(/^\/private\/var\//u,'/var/');
		const proofSession=await context.newCDPSession(page);
		const command=await proofSession.send('Browser.getBrowserCommandLine');
		if(!command.arguments.some(value=>value===`--user-data-dir=${profile}`)||!command.arguments.some(value=>normalize(value)===normalize(executable)))throw new Error('The debug session does not belong to this executable and generated profile.');
		const nativeProfile=await page.evaluate(()=>{for(const name of ['@electron/remote','electron']){try{const load=window.require??(typeof require==='function'?require:undefined);const module=load?.(name),nativeApp=module?.app??module?.remote?.app;if(nativeApp?.getPath)return nativeApp.getPath('userData');}catch{/* Try the next supported host bridge. */}}return null;});
		if(!nativeProfile||normalize(nativeProfile)!==normalize(profile))throw new Error('Native user-data isolation could not be proved; no UI action was taken.');
		await page.waitForFunction(()=>Boolean(window.app?.vault?.adapter?.getBasePath),undefined,{timeout:20000});
		const boundVault=await page.evaluate(()=>window.app.vault.adapter.getBasePath());
		if(normalize(boundVault)!==normalize(vault))throw new Error('The test app opened an unexpected vault; no UI action was taken.');
		await context.route('**/*',route=>{const url=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(url.hostname)||['app:','file:','data:','blob:','devtools:'].includes(url.protocol))return route.continue();return route.abort('blockedbyclient');});
		console.log('PASS: executable, native user-data directory and fixture vault are verified before UI actions.');
		page.setDefaultTimeout(15000);
		// The hidden window never has OS focus; let the page behave as focused.
		const session = await context.newCDPSession(page);
		await session.send('Emulation.setFocusEmulationEnabled', { enabled: true });
		// Quitting the disposable app can race Electron's before-unload dialog.
		page.on('dialog', dialog => { void dialog.accept().catch(() => {}); });
		page.on('pageerror', error => { errors.push(error.message); console.error('Renderer error:', error.message); });
		page.on('console', message => { if (message.type() === 'error') { errors.push(message.text()); console.error('Console:', message.text()); } });
		await page.waitForFunction(() => window.app?.workspace?.layoutReady, undefined, { timeout: 20000 });
		// The theme must be the active one, loaded from the fixture folder, byte for byte.
		const loaded = await page.evaluate(async name => {
			await new Promise(resolve => setTimeout(resolve, 500));
			const artifacts = {};
			for (const file of ['theme.css', 'manifest.json']) artifacts[file] = await window.app.vault.adapter.read(`.obsidian/themes/${name}/${file}`);
			return { active: window.app.customCss.theme, artifacts };
		}, name);
		if (loaded.active !== name) throw new Error(`The active theme is ${loaded.active}, not ${name}.`);
		for (const [file, content] of Object.entries(loaded.artifacts)) {
			if (sha(content) !== artifactHashes[file]) throw new Error(`Host artifact differs from the source: ${file}`);
		}
		console.log('PASS: active theme, fixture folder and SHA-256 of theme.css and manifest.json match.', JSON.stringify(artifactHashes));
		await page.evaluate(async()=>{await document.fonts.ready;});
		return { page, vault, directory, errors, close };
	} catch (error) {
		await close();
		throw error;
	}
}
