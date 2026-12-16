import { contentDisposition } from './content-disposition';
import { isPreviewable, resolveMimeType } from './files';

export function binaryResponse(data: Uint8Array, headers: Record<string, string>): Response {
	return new Response(new Blob([data as BlobPart]), { headers });
}

export function fileResponse(
	file: { name: string; mime_type: string },
	data: Uint8Array,
	forceDownload: boolean
): Response {
	const mode = forceDownload || !isPreviewable(file.mime_type, file.name) ? 'attachment' : 'inline';
	return binaryResponse(data, {
		'content-type': resolveMimeType(file.name, file.mime_type),
		'content-length': String(data.byteLength),
		'content-disposition': contentDisposition(file.name, mode),
		'cache-control': 'private, max-age=0, must-revalidate'
	});
}
