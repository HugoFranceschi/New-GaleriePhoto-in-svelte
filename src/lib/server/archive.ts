import { contentDisposition } from './content-disposition.ts';
import { readFile } from './storage.ts';
import { createZip, type ZipEntry } from './zip.ts';
import type { Archive } from './services.ts';

/**
 * Packs an archive into a ZIP response. A missing physical file is skipped.
 * Returns null when every file of the archive is missing on disk.
 */
export async function archiveResponse(archive: Archive): Promise<Response | null> {
	const entries: ZipEntry[] = [];
	for (const entry of archive.entries) {
		try {
			entries.push({ path: entry.path, data: await readFile(entry.storageName) });
		} catch {
			// Fichier absent du disque : on continue avec les autres.
		}
	}
	if (archive.entries.length > 0 && entries.length === 0) return null;

	const body = createZip(entries);
	return new Response(new Blob([body as BlobPart]), {
		headers: {
			'content-type': 'application/zip',
			'content-length': String(body.byteLength),
			'content-disposition': contentDisposition(`${archive.name}.zip`, 'attachment'),
			'cache-control': 'private, max-age=0, must-revalidate'
		}
	});
}
