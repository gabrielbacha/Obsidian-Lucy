import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import { execFileSync } from "node:child_process";
import { release, assets } from "../scripts/release.mjs";

function fixture(t) {
	const directory = mkdtempSync(join(tmpdir(), "lucy-release-test-"));
	t.after(() => rmSync(directory, { recursive: true, force: true }));
	writeFileSync(join(directory, assets[0]), JSON.stringify({ version: "1.0.1" }));
	writeFileSync(join(directory, assets[1]), "/*\n * Version: 1.0.1\n */\n");
	writeFileSync(join(directory, "generated.txt"), "Generated theme archive fixture.\n");
	for (const name of assets.slice(2))
		execFileSync("zip", ["-q", join(directory, name), "generated.txt"], { cwd: directory });
	const state = {
		release: null,
		files: new Map(),
		calls: [],
		failUpload: null,
		corrupt: false,
		viewError: null,
	};
	const gh = (args) => {
		state.calls.push(args);
		const operation = args[1];
		const ok = (stdout) => ({ status: 0, stdout: stdout ?? "", stderr: "" });
		if (operation === "view") {
			if (state.viewError) return { status: 1, stderr: state.viewError };
			if (!state.release) return { status: 1, stderr: "release not found" };
			return ok(
				JSON.stringify({
					...state.release,
					assets: [...state.files].map(([name, bytes]) => ({ name, size: bytes.length })),
				}),
			);
		}
		if (operation === "create") {
			assert.ok(args.includes("--draft"));
			assert.ok(args.includes("--verify-tag"));
			state.release = { isDraft: true, tagName: args[2] };
			return ok();
		}
		if (operation === "upload") {
			assert.equal(state.release.isDraft, true);
			assert.ok(args.includes("--clobber"));
			const name = basename(args[3]);
			if (name === state.failUpload) return { status: 1, stderr: "generated upload failure" };
			state.files.set(name, readFileSync(args[3]));
			return ok();
		}
		if (operation === "download") {
			const name = args[args.indexOf("--pattern") + 1];
			const destination = args[args.indexOf("--dir") + 1];
			writeFileSync(
				join(destination, name),
				state.corrupt ? Buffer.from("wrong bytes") : state.files.get(name),
			);
			return ok();
		}
		if (operation === "edit") {
			assert.ok(args.includes("--draft=false"));
			state.release.isDraft = false;
			return ok();
		}
		throw new Error(`Unexpected generated command: ${args}`);
	};
	return {
		directory,
		state,
		run: () => release({ tag: "1.0.1", repo: "generated/lucy", directory, gh }),
	};
}
test("upload failure stays draft; same tag retry repairs assets before publication", (t) => {
	const f = fixture(t);
	f.state.failUpload = "lucy-typora.zip";
	assert.throws(f.run, /upload failure/);
	assert.equal(f.state.release.isDraft, true);
	assert.equal(
		f.state.calls.some((args) => args[1] === "edit"),
		false,
	);
	f.state.files.set("theme.css", Buffer.from("old incomplete upload"));
	f.state.failUpload = null;
	const result = f.run();
	assert.equal(result.outcome, "published");
	assert.equal(f.state.files.size, 4);
	assert.equal(f.state.calls.filter((args) => args[1] === "create").length, 1);
	assert.equal(f.state.release.isDraft, false);
	assert.deepEqual(f.state.files.get("theme.css"), readFileSync(join(f.directory, "theme.css")));
});
test("download checksum failure leaves the draft unpublished", (t) => {
	const f = fixture(t);
	f.state.corrupt = true;
	assert.throws(f.run, /checksum mismatch/);
	assert.equal(f.state.release.isDraft, true);
});
test("published complete retry is read-only; incomplete public release is refused", (t) => {
	const f = fixture(t);
	f.run();
	f.state.calls = [];
	assert.equal(f.run().outcome, "already complete");
	assert.equal(
		f.state.calls.some((args) => ["create", "upload", "edit"].includes(args[1])),
		false,
	);
	f.state.files.delete("theme.css");
	f.state.calls = [];
	assert.throws(f.run, /Missing or incorrect/);
	assert.equal(f.state.release.isDraft, false);
	assert.equal(
		f.state.calls.some((args) => ["create", "upload", "edit"].includes(args[1])),
		false,
	);
});
test("authentication failure does not create a release", (t) => {
	const f = fixture(t);
	f.state.viewError = "HTTP 401 Bad credentials";
	assert.throws(f.run, /Cannot inspect/);
	assert.equal(f.state.release, null);
});
test("invalid version or missing asset prevents every remote command", (t) => {
	const f = fixture(t);
	writeFileSync(join(f.directory, "manifest.json"), JSON.stringify({ version: "1.0.2" }));
	assert.throws(f.run, /tag must match/);
	assert.equal(f.state.calls.length, 0);
	rmSync(join(f.directory, "lucy-zed.zip"));
	assert.throws(f.run);
	assert.equal(f.state.calls.length, 0);
});
test("a corrupt archive with a valid ZIP prefix prevents remote commands", (t) => {
	const f = fixture(t);
	writeFileSync(join(f.directory, "lucy-zed.zip"), Buffer.from([80, 75, 3, 4, 1, 2]));
	assert.throws(f.run, /ZIP integrity/);
	assert.equal(f.state.calls.length, 0);
});
