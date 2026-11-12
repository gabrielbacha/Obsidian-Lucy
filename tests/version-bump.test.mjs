import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bumpVersion, recoverVersion } from "../scripts/version-transaction.mjs";

const names = ["manifest.json", "versions.json", "theme.css"];
function fixture(t) {
	const directory = mkdtempSync(join(tmpdir(), "lucy-version-test-"));
	t.after(() => rmSync(directory, { recursive: true, force: true }));
	const values = [
		JSON.stringify({ name: "Generated Lucy", version: "1.0.0", minAppVersion: "1.13.0" }),
		JSON.stringify({ "1.0.0": "1.13.0" }),
		"/*\n * Version: 1.0.0\n */\nbody { color: blue; }\n",
	];
	names.forEach((name, index) => writeFileSync(join(directory, name), values[index]));
	return {
		directory,
		snapshot: () => names.map((name) => readFileSync(join(directory, name), "utf8")),
	};
}
test("invalid or duplicate theme headers leave every version file unchanged", (t) => {
	for (const theme of ["no header", " * Version: 1.0.0\n * Version: 1.0.0\n"]) {
		const f = fixture(t);
		writeFileSync(join(f.directory, "theme.css"), theme);
		const before = f.snapshot();
		assert.throws(() => bumpVersion("1.0.1", f.directory), /one version header/);
		assert.deepEqual(f.snapshot(), before);
		assert.equal(existsSync(join(f.directory, ".lucy-version-transaction.json")), false);
	}
});
test("valid bump synchronizes all three files and removes transaction files", (t) => {
	const f = fixture(t);
	bumpVersion("1.0.1", f.directory);
	const [manifest, versions, theme] = f.snapshot();
	assert.equal(JSON.parse(manifest).version, "1.0.1");
	assert.equal(JSON.parse(versions)["1.0.1"], "1.13.0");
	assert.match(theme, / \* Version: 1\.0\.1\n/);
	assert.equal(existsSync(join(f.directory, ".lucy-version-transaction.json")), false);
});
test("failure after the first replacement restores exact bytes", (t) => {
	const f = fixture(t);
	const before = f.snapshot();
	assert.throws(
		() =>
			bumpVersion("1.0.1", f.directory, (index) => {
				if (index === 1) throw new Error("generated disk fault");
			}),
		/disk fault/,
	);
	assert.deepEqual(f.snapshot(), before);
});
test("interrupted transaction restores known bytes and refuses separate edits", (t) => {
	const f = fixture(t);
	const before = f.snapshot();
	const entries = names.map((name, index) => ({
		name,
		before: Buffer.from(before[index]).toString("base64"),
		after: Buffer.from("generated new bytes").toString("base64"),
	}));
	const journal = join(f.directory, ".lucy-version-transaction.json");
	writeFileSync(journal, JSON.stringify(entries));
	writeFileSync(join(f.directory, names[0]), "generated new bytes");
	recoverVersion(f.directory);
	assert.deepEqual(f.snapshot(), before);
	writeFileSync(journal, JSON.stringify(entries));
	writeFileSync(join(f.directory, names[1]), "separate edit");
	const changed = f.snapshot();
	assert.throws(() => recoverVersion(f.directory), /changed separately/);
	assert.deepEqual(f.snapshot(), changed);
	assert.equal(existsSync(journal), true);
});
test("invalid version data and symlinked files are refused before writes", (t) => {
	const f = fixture(t);
	const before = f.snapshot();
	assert.throws(() => bumpVersion("v1.0.1", f.directory), /Invalid release/);
	assert.deepEqual(f.snapshot(), before);
	rmSync(join(f.directory, "versions.json"));
	symlinkSync(join(f.directory, "manifest.json"), join(f.directory, "versions.json"));
	assert.throws(() => bumpVersion("1.0.1", f.directory), /regular file/);
	assert.equal(readFileSync(join(f.directory, "manifest.json"), "utf8"), before[0]);
});
