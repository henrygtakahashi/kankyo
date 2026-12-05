// Build step: copies the migration files next to the compiled loader, so dist/ (and the image
// built from it) carries them. Run by this package's "build" script after tsc.
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { URL } from "node:url";

const from = new URL("../src/shared/migrations/", import.meta.url);
const to = new URL("../dist/shared/migrations/", import.meta.url);
mkdirSync(to, { recursive: true });
for (const name of readdirSync(from).filter((n) => n.endsWith(".sql"))) cpSync(new URL(name, from), new URL(name, to));
