import { bumpVersion } from "./scripts/version-transaction.mjs";

bumpVersion(process.env.npm_package_version);
