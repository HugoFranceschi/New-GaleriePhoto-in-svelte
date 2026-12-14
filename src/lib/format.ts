export type FileKind = 'image' | 'pdf' | 'video' | 'audio' | 'archive' | 'text' | 'other';

export function isPreviewable(mimeType: string): boolean {
	return mimeType.startsWith('image/') || mimeType === 'application/pdf';
}

export function fileKind(mimeType: string, name: string): FileKind {
	const ext = name.split('.').pop()?.toLowerCase() ?? '';
	if (mimeType.startsWith('image/')) return 'image';
	if (mimeType === 'application/pdf' || ext === 'pdf') return 'pdf';
	if (mimeType.startsWith('video/')) return 'video';
	if (mimeType.startsWith('audio/')) return 'audio';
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
