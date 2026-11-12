import {
	lstatSync,
	readFileSync,
	writeFileSync,
	renameSync,
	unlinkSync,
	existsSync,
	openSync,
	fsyncSync,
	closeSync,
} from "node:fs";
import { resolve } from "node:path";

const files = ["manifest.json", "versions.json", "theme.css"];
const versionFiles = directory => existsSync(resolve(directory, "package.json")) ? ["package.json", ...files] : files;
const journalName = ".lucy-version-transaction.json";
const regular = (path) => {
	if (!lstatSync(path).isFile()) throw new Error(`Expected a regular file: ${path}`);
};
function flush(path) {
	const descriptor = openSync(path, "r");
	try {
		fsyncSync(descriptor);
	} finally {
		closeSync(descriptor);
	}
}
function replace(path, bytes) {
	const temporary = `${path}.lucy-version-tmp`;
	let created = false;
	try {
		writeFileSync(temporary, bytes, { flag: "wx", mode: lstatSync(path).mode & 0o777 });
		created = true;
		flush(temporary);
		renameSync(temporary, path);
	} finally {
		if (created && existsSync(temporary)) unlinkSync(temporary);
	}
}

// Do not overwrite a separate edit when recovering a stopped transaction.
export function recoverVersion(directory) {
	const journal = resolve(directory, journalName);
	if (!existsSync(journal)) return;
	regular(journal);
	if (lstatSync(journal).size > 16 * 1024 * 1024)
		throw new Error("Oversized Lucy version recovery journal");
	const entries = JSON.parse(readFileSync(journal, "utf8"));
	const expectedFiles = Array.isArray(entries) && entries.length === 3 ? files : versionFiles(directory);
	if (
		!Array.isArray(entries) ||
		entries.length !== expectedFiles.length ||
		entries.some(
			(entry, index) =>
				entry.name !== expectedFiles[index] ||
				typeof entry.before !== "string" ||
				typeof entry.after !== "string",
		)
	) {
		throw new Error("Invalid Lucy version recovery journal");
	}
	for (const entry of entries) {
		const path = resolve(directory, entry.name);
		regular(path);
		const bytes = readFileSync(path).toString("base64");
		if (bytes !== entry.before && bytes !== entry.after)
			throw new Error(`Version recovery needs review: ${entry.name} changed separately`);
	}
	for (const entry of entries)
		replace(resolve(directory, entry.name), Buffer.from(entry.before, "base64"));
	unlinkSync(journal);
}

/** @param {string | undefined} targetVersion @param {string} directory @param {(index:number)=>void} beforeReplace */
export function bumpVersion(targetVersion, directory = process.cwd(), beforeReplace = () => {}) {
	if (!/^\d+\.\d+\.\d+$/.test(targetVersion ?? "")) throw new Error("Invalid release version");
	recoverVersion(directory);
	const names = versionFiles(directory);
	const originals = names.map((name) => {
		const path = resolve(directory, name);
		regular(path);
		return readFileSync(path);
	});
	const original = name => originals[names.indexOf(name)];
	const manifest = JSON.parse(original("manifest.json").toString("utf8"));
	const versions = JSON.parse(original("versions.json").toString("utf8"));
	if (
		!manifest ||
		typeof manifest !== "object" ||
		Array.isArray(manifest) ||
		!/^\d+\.\d+\.\d+$/.test(manifest.version ?? "") ||
		typeof manifest.minAppVersion !== "string" ||
		!/^\d+\.\d+\.\d+$/.test(manifest.minAppVersion) ||
		!versions ||
		typeof versions !== "object" ||
		Array.isArray(versions)
	)
		throw new Error("Invalid manifest or versions file");
	const theme = original("theme.css").toString("utf8");
	const pattern = /^( \* Version: )\d+\.\d+\.\d+$/gm;
	if ([...theme.matchAll(pattern)].length !== 1)
		throw new Error("Expected one version header in theme.css");
	manifest.version = targetVersion;
	versions[targetVersion] = manifest.minAppVersion;
	const values = { "manifest.json": JSON.stringify(manifest, null, "\t"), "versions.json": JSON.stringify(versions, null, "\t"), "theme.css": theme.replace(pattern, `$1${targetVersion}`) };
	if (names.includes("package.json")) {
		const pkg = JSON.parse(original("package.json").toString("utf8"));
		if (!/^\d+\.\d+\.\d+$/.test(pkg.version ?? "")) throw new Error("Invalid package version");
		pkg.version = targetVersion; values["package.json"] = JSON.stringify(pkg, null, "\t") + "\n";
	}
	const updates = names.map(name => Buffer.from(values[name]));
	const journal = resolve(directory, journalName);
	writeFileSync(
		journal,
		JSON.stringify(
			names.map((name, index) => ({
				name,
				before: originals[index].toString("base64"),
				after: updates[index].toString("base64"),
			})),
		),
		{ flag: "wx", mode: 0o600 },
	);
	flush(journal);
	try {
		for (let index = 0; index < names.length; index++) {
			beforeReplace(index);
			replace(resolve(directory, names[index]), updates[index]);
		}
		unlinkSync(journal);
	} catch (error) {
		recoverVersion(directory);
		throw error;
	}
}
