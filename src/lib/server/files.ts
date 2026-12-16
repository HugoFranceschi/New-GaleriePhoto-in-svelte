import { isPreviewable as baseIsPreviewable, resolveMimeType } from '../format';

export function isPreviewable(mimeType: string, name = ''): boolean {
	return baseIsPreviewable(mimeType, name);
}

export { resolveMimeType };
