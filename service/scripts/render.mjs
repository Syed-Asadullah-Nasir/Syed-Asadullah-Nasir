// Writes activity.svg and stack.svg into a folder using the same renderers as the API.
// Used by the optional GitHub Actions fallback (see README). Usage: node scripts/render.mjs ../assets
// On any GitHub error it exits non-zero and leaves existing files untouched.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderActivity } from '../lib/activity.js';
import { fetchProfile } from '../lib/github.js';
import { DEFAULT_USER } from '../lib/http.js';
import stack from '../lib/stack.generated.js';
import { renderStack } from '../lib/stack.js';

const outDir = resolve(process.argv[2] ?? '.');
const data = await fetchProfile(DEFAULT_USER, process.env.GITHUB_TOKEN);
await mkdir(outDir, { recursive: true });
await writeFile(resolve(outDir, 'activity.svg'), renderActivity(data));
await writeFile(resolve(outDir, 'stack.svg'), renderStack(stack));
console.log(`wrote activity.svg and stack.svg to ${outDir} (${data.total} contributions)`);
