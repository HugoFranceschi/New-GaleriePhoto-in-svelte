export function isPreviewable(mimeType: string): boolean {
	return mimeType.startsWith('image/') || mimeType === 'application/pdf';
}
