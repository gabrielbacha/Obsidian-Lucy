// Screenshots for the Obsidian Community listing, from a made-up demo vault, in an isolated, hidden Obsidian.
//   OBSIDIAN_EXECUTABLE=/Applications/Obsidian.app/Contents/MacOS/Obsidian \
//   LUCY_PLAYWRIGHT_PACKAGE=<a package.json with Playwright installed> \
//   node tests/listing-screenshots.mjs <out-dir>
// Writes desktop-1..3.png (1200 × 800) and mobile-1..2.png (900 × 1600, Obsidian's own mobile layout).
// Each is captured at 2× and scaled down to the listing's exact size.
// Pattern: Obsidian-Better-Search/tests/listing-screenshots.mjs.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launchObsidian } from './obsidian-harness.mjs';

const OUT = process.argv[2];
if (!OUT) throw new Error('Usage: node tests/listing-screenshots.mjs <out-dir>');
mkdirSync(OUT, { recursive: true });

const ESSAY = 'Writing/The case for slower mornings.md';
const GARDEN = 'Projects/Garden plan 2027.md';
const WEEK = 'Planning/Week 49.md';
const DEMO_VAULT = {
	[ESSAY]: `# The case for slower mornings

For three years I started work at seven and answered messages before breakfast. The days felt full and the weeks felt empty.

## What changed

I moved the first hour of the day away from the inbox. Nothing else in my schedule moved, yet the work I cared about started to finish.

> The first hour sets the tone for the rest of the day. Spend it on the thing that matters, not the thing that shouts.

## Three rules I kept

1. No screens until the kettle has boiled.
2. Write one page before reading anything.
3. Open messages only after the first real task is done.

## What I noticed

- Fewer half-finished drafts at the end of the week.
- Calmer meetings, because I arrived with a plan.
- Evenings that belong to the evening again.

## Open questions

Does this survive a week of travel? I will test it in January and write a follow-up.
`,
	[GARDEN]: `# Garden plan 2027

## Beds

### Bed A: salad
- Lettuce, rocket and radish, sown every three weeks from March.

### Bed B: tomatoes
- Six cordon plants against the warm south wall, basil between them.

> [!tip] Sowing window
> Start tomatoes indoors in the last week of February. Move them out once nights stay above 10 °C.

> [!warning] Slugs
> Check the salad bed after every rain.

## Budget

| Item | Cost |
| --- | --- |
| Timber for two beds | €140 |
| Compost, 600 litres | €60 |
`,
	[WEEK]: `# Week 49

> [!note] Theme of the week
> Finish the draft before starting anything new.

## Tasks

- [x] Send the chapter outline to Ana
- [x] Book the dentist
- [ ] Rewrite the opening of chapter two
- [ ] Order seeds for the spring sowing

## Notes from the editor call

- Structure
	- Move the travel story earlier
		- It explains why the rules exist
		- Cut the second airport scene
- Tone
	- Fewer adverbs in the opening

> [!success] Done this week
> First full draft of chapter one, 4,200 words.
`,
	'Writing/Ideas.md': '# Ideas\n\n- A short piece on walking meetings\n',
	'Reading/Four Thousand Weeks.md': '# Four Thousand Weeks\n\nNotes on time and attention.\n',
	'Reading/The Creative Act.md': '# The Creative Act\n\nNotes on making things.\n',
	'Projects/Kitchen shelves.md': '# Kitchen shelves\n\n- [ ] Measure the alcove\n',
	'Planning/Week 48.md': '# Week 48\n\n- [x] Draft chapter one\n',
	'Inbox.md': '# Inbox\n\n- Call the plumber about the outside tap\n',
};

const { page, close } = await launchObsidian({ files: DEMO_VAULT, app: { showInlineTitle: false } });
try {
	const session = await page.context().newCDPSession(page);
	let size = { width: 1200, height: 800 };
	const setSize = async (width, height) => {
		size = { width, height };
		await session.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
	};
	// The pointer rests on the empty middle of the tab bar, away from content and tooltips.
	const shot = async (name, mouse = { x: size.width - 160, y: 12 }) => {
		await page.mouse.move(mouse.x, mouse.y);
		await page.waitForTimeout(700);
		await page.evaluate(() => document.querySelectorAll('.notice').forEach(n => n.remove()));
		const file = path.join(OUT, `${name}.png`);
		await page.screenshot({ path: file });
		execFileSync('sips', ['--resampleHeightWidth', String(size.height * (name.startsWith('mobile') ? 2 : 1)), String(size.width * (name.startsWith('mobile') ? 2 : 1)), file], { stdio: 'ignore' });
		console.log('Wrote', file);
	};
	const focusMain = () => page.evaluate(() => {
		window.activeWindow = window;
		window.activeDocument = document;
	});
	const openNote = (p, mode = 'source') => page.evaluate(async ({ notePath, mode }) => {
		const leaf = window.app.workspace.getLeavesOfType('markdown')[0] ?? window.app.workspace.getLeaf(true);
		await leaf.setViewState({ type: 'markdown', state: { file: notePath, mode, source: false } });
		window.app.workspace.setActiveLeaf(leaf, { focus: true });
		const explorer = window.app.workspace.getLeavesOfType('file-explorer')[0];
		explorer?.view.revealInFolder?.(window.app.vault.getAbstractFileByPath(notePath));
	}, { notePath: p, mode });
	// Live Preview shows the Markdown of the line with the cursor: park it at the end of a plain line.
	const parkCursor = line => page.evaluate(line => {
		const editor = window.app.workspace.getLeavesOfType('markdown')[0].view.editor;
		const index = editor.getValue().split('\n').findIndex(l => l.startsWith(line));
		editor.setCursor({ line: index, ch: editor.getLine(index).length });
		editor.blur();
	}, line);
	const setTheme = theme => page.evaluate(theme => { window.app.vault.setConfig('theme', theme); window.app.changeTheme(theme); }, theme);

	await setSize(1200, 800);
	await focusMain();
	// A throwaway vault has no Sync account: drop Sync's warning icon from the status bar.
	await page.evaluate(() => window.app.internalPlugins.getPluginById('sync')?.disable(true));
	await page.evaluate(() => {
		window.app.workspace.leftSplit.expand();
		const explorer = window.app.workspace.getLeavesOfType('file-explorer')[0];
		if (explorer) window.app.workspace.revealLeaf(explorer);
		window.app.workspace.rightSplit.collapse();
	});
	await setTheme('moonstone');

	// Desktop 1: light mode, a writing note with headings, a blockquote and lists.
	await openNote(ESSAY);
	await page.waitForTimeout(800);
	await parkCursor('For three years');
	await shot('desktop-1');

	// Desktop 2: dark mode, headings, lists and callouts.
	await setTheme('obsidian');
	await openNote(GARDEN);
	await page.waitForTimeout(800);
	await parkCursor('- Lettuce');
	await shot('desktop-2');

	// Desktop 3: light mode, callouts, checkboxes and three levels of bullets.
	await setTheme('moonstone');
	await openNote(WEEK);
	await page.waitForTimeout(800);
	await parkCursor('# Week 49');
	await shot('desktop-3');

	// Mobile: Obsidian's own mobile layout at a phone's width, with a phone's touch media features.
	await page.evaluate(() => window.app.emulateMobile(true));
	await page.waitForFunction(() => document.body.classList.contains('is-mobile'), undefined, { timeout: 30000 });
	await setSize(450, 800);
	await session.send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'none' }, { name: 'pointer', value: 'coarse' }] });
	await page.waitForTimeout(1500);
	await focusMain();
	await setTheme('moonstone');
	await page.evaluate(() => window.app.workspace.leftSplit.collapse());

	// Mobile 1: light, Reading view of the essay.
	await openNote(ESSAY, 'preview');
	await page.waitForTimeout(800);
	await shot('mobile-1', { x: 225, y: 4 });

	// Mobile 2: dark, editing the weekly note.
	await setTheme('obsidian');
	await openNote(WEEK);
	await page.waitForTimeout(800);
	await page.evaluate(() => {
		const editor = window.app.workspace.getLeavesOfType('markdown')[0].view.editor;
		const index = editor.getValue().split('\n').findIndex(l => l.startsWith('- [ ] Rewrite the opening'));
		editor.setCursor({ line: index, ch: editor.getLine(index).length });
		editor.focus();
	});
	await page.waitForTimeout(500);
	await shot('mobile-2', { x: 225, y: 4 });
	await page.evaluate(() => window.app.emulateMobile(false));
} finally {
	await close();
}
