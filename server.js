// adapter-node limits request bodies to 512 KB by default.
// Photo uploads need a much higher limit.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

process.env.BODY_SIZE_LIMIT = process.env.BODY_SIZE_LIMIT || 'Infinity';
const entry = pathToFileURL(path.resolve('.svelte-kit/output/server/index.js')).href;
await import(entry);
