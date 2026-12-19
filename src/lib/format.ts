export type FileKind = 'image' | 'pdf' | 'video' | 'audio' | 'archive' | 'text' | 'other';

const IMAGE_MIME_BY_EXT: Record<string, string> = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	jfif: 'image/jpeg',
	jpe: 'image/jpeg',
	png: 'image/png',
	gif: 'image/gif',
	webp: 'image/webp',
	avif: 'image/avif',
	bmp: 'image/bmp',
	svg: 'image/svg+xml',
	heic: 'image/heic',
	heif: 'image/heif'
};

const VIDEO_MIME_BY_EXT: Record<string, string> = {
	mp4: 'video/mp4',
	m4v: 'video/mp4',
	webm: 'video/webm',
	ogv: 'video/ogg',
	mov: 'video/quicktime',
	mpg: 'video/mpeg',
	mpeg: 'video/mpeg',
	avi: 'video/x-msvideo',
	mkv: 'video/x-matroska'
};

const MIME_BY_EXT: Record<string, string> = {
	...IMAGE_MIME_BY_EXT,
	...VIDEO_MIME_BY_EXT,
	pdf: 'application/pdf'
};

function extensionOf(name: string): string {
	const dot = name.lastIndexOf('.');
	return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Uses the file extension when the browser sends no usable MIME type. */
export function resolveMimeType(name: string, mimeType: string): string {
	const given = (mimeType ?? '').trim();
	if (given && given !== 'application/octet-stream') return given;
	return MIME_BY_EXT[extensionOf(name)] ?? (given || 'application/octet-stream');
}

export function isPreviewable(mimeType: string, name = ''): boolean {
	const type = resolveMimeType(name, mimeType);
	return type.startsWith('image/') || type.startsWith('video/') || type === 'application/pdf';
}

export function fileKind(mimeType: string, name: string): FileKind {
	const ext = extensionOf(name);
	const type = resolveMimeType(name, mimeType);
	if (type.startsWith('image/')) return 'image';
	if (type === 'application/pdf') return 'pdf';
	if (type.startsWith('video/')) return 'video';
	if (type.startsWith('audio/')) return 'audio';
	if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
	if (mimeType.startsWith('text/') || ['txt', 'md', 'json', 'csv', 'log', 'html', 'css'].includes(ext)) {
		return 'text';
	}
	return 'other';
}

export function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} o`;
	const units = ['Ko', 'Mo', 'Go', 'To'];
	let value = bytes / 1024;
	let index = 0;
	while (value >= 1024 && index < units.length - 1) {
		value /= 1024;
		index += 1;
	}
	return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(value: string): string {
	if (!value) return '';
	const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
	const date = new Date(normalized);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}
