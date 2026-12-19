import { contentDisposition } from './content-disposition';
import { isPreviewable, resolveMimeType } from './files';

export function binaryResponse(
	data: Uint8Array,
	headers: Record<string, string>,
	status = 200
): Response {
	return new Response(new Blob([data as BlobPart]), { status, headers });
}

type ByteRange = { start: number; end: number } | 'invalid' | null;

function parseRange(header: string, size: number): ByteRange {
	const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
	if (!match) return null;
	const [, rawStart, rawEnd] = match;
	if (rawStart === '' && rawEnd === '') return null;
	if (size <= 0) return 'invalid';
	let start: number;
	let end: number;
	if (rawStart === '') {
		const suffix = Number(rawEnd);
		if (!Number.isFinite(suffix) || suffix <= 0) return 'invalid';
		start = Math.max(size - suffix, 0);
		end = size - 1;
	} else {
		start = Number(rawStart);
		end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);
		if (!Number.isFinite(start) || start < 0 || start >= size || end < start) return 'invalid';
	}
	return { start, end };
}

export function fileResponse(
	file: { name: string; mime_type: string },
	data: Uint8Array,
	forceDownload: boolean,
	rangeHeader?: string | null
): Response {
	const mode = forceDownload || !isPreviewable(file.mime_type, file.name) ? 'attachment' : 'inline';
	const headers: Record<string, string> = {
		'content-type': resolveMimeType(file.name, file.mime_type),
		'content-disposition': contentDisposition(file.name, mode),
		'accept-ranges': 'bytes',
		'cache-control': 'private, max-age=0, must-revalidate'
	};

	if (mode === 'inline' && rangeHeader) {
		const range = parseRange(rangeHeader, data.byteLength);
		if (range === 'invalid') {
			return new Response(null, {
				status: 416,
				headers: { ...headers, 'content-range': `bytes */${data.byteLength}` }
			});
		}
		if (range) {
			const chunk = data.subarray(range.start, range.end + 1);
			return binaryResponse(
				chunk,
				{
					...headers,
					'content-length': String(chunk.byteLength),
					'content-range': `bytes ${range.start}-${range.end}/${data.byteLength}`
				},
				206
			);
		}
	}

	return binaryResponse(data, { ...headers, 'content-length': String(data.byteLength) });
}
