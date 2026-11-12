import { createHash } from "node:crypto";
import { lstatSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const assets = ["manifest.json", "theme.css", "lucy-typora.zip", "lucy-zed.zip"];
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
function runGh(args) {
	const result = spawnSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
	if (result.error) throw result.error;
	return result;
}

export function release({ tag, repo, directory = process.cwd(), gh = runGh }) {
	if (!/^\d+\.\d+\.\d+$/.test(tag ?? "") || !/^[\w.-]+\/[\w.-]+$/.test(repo ?? ""))
		throw new Error("An exact version tag and owner/repository are required");
	const expected = assets.map((name) => {
		const path = resolve(directory, name);
		if (!lstatSync(path).isFile()) throw new Error(`Expected a regular asset: ${name}`);
		const bytes = readFileSync(path);
		if (!bytes.length) throw new Error(`Empty release asset: ${name}`);
		if (name.endsWith(".zip") && !bytes.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4])))
			throw new Error(`Invalid ZIP asset: ${name}`);
		if (name.endsWith(".zip")) {
			const check = spawnSync("unzip", ["-t", path], {
				encoding: "utf8",
				stdio: ["ignore", "pipe", "pipe"],
			});
			if (check.error || check.status !== 0)
				throw new Error(`ZIP integrity check failed: ${name}`);
		}
		return { name, path, size: bytes.length, sha256: digest(bytes) };
	});
	if (
		JSON.parse(readFileSync(expected[0].path, "utf8")).version !== tag ||
		!readFileSync(expected[1].path, "utf8").includes(` * Version: ${tag}\n`)
	)
		throw new Error("Release tag must match manifest.json and theme.css");
	const command = (...args) => {
		const result = gh([...args, "--repo", repo]);
		if (result.status !== 0) throw new Error(`gh ${args[1]} failed: ${result.stderr}`);
		return result.stdout;
	};
	const viewArgs = ["release", "view", tag, "--json", "isDraft,tagName,assets", "--repo", repo];
	let view = gh(viewArgs);
	if (view.status !== 0) {
		// An authentication or transport failure must not create a second release.
		if (!/release not found|HTTP 404/i.test(view.stderr ?? ""))
			throw new Error(`Cannot inspect release: ${view.stderr}`);
		command(
			"release",
			"create",
			tag,
			"--draft",
			"--verify-tag",
			"--title",
			tag,
			"--notes",
			"Lucy theme release.",
		);
		view = gh(viewArgs);
		if (view.status !== 0) throw new Error("Cannot inspect the new draft release");
	}
	const current = JSON.parse(view.stdout);
	if (current.tagName !== tag || typeof current.isDraft !== "boolean")
		throw new Error("Unexpected release identity");
	if (current.isDraft)
		for (const asset of expected) command("release", "upload", tag, asset.path, "--clobber");
	const fresh = JSON.parse(command("release", "view", tag, "--json", "isDraft,tagName,assets"));
	if (fresh.tagName !== tag || fresh.isDraft !== current.isDraft || !Array.isArray(fresh.assets))
		throw new Error("Release changed during validation");
	const temporary = mkdtempSync(join(tmpdir(), "lucy-release-check-"));
	try {
		for (const asset of expected) {
			if (
				fresh.assets.filter((item) => item.name === asset.name && item.size === asset.size)
					.length !== 1
			)
				throw new Error(`Missing or incorrect release asset: ${asset.name}`);
			command("release", "download", tag, "--pattern", asset.name, "--dir", temporary);
			const path = join(temporary, asset.name);
			if (!lstatSync(path).isFile() || digest(readFileSync(path)) !== asset.sha256)
				throw new Error(`Release checksum mismatch: ${asset.name}`);
		}
	} finally {
		rmSync(temporary, { recursive: true, force: true });
	}
	if (current.isDraft) command("release", "edit", tag, "--draft=false", "--verify-tag");
	const published = JSON.parse(
		command("release", "view", tag, "--json", "isDraft,tagName,assets"),
	);
	if (published.tagName !== tag || published.isDraft !== false)
		throw new Error("Release publication was not confirmed");
	return {
		tag,
		outcome: current.isDraft ? "published" : "already complete",
		assets: expected.map(({ name, size, sha256 }) => ({ name, size, sha256 })),
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	const args = process.argv.slice(2);
	if (args.length !== 4 || args[0] !== "--tag" || args[2] !== "--repo")
		throw new Error("Usage: release.mjs --tag VERSION --repo OWNER/REPO");
	console.log(JSON.stringify(release({ tag: args[1], repo: args[3] }), null, 2));
}
