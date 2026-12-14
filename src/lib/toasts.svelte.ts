export type ToastType = 'success' | 'error' | 'info';

export interface Toast {
	id: string;
	message: string;
	type: ToastType;
}

let toasts = $state<Toast[]>([]);

export function getToasts(): Toast[] {
	return toasts;
}

export function pushToast(message: string, type: ToastType = 'info'): void {
	const id = crypto.randomUUID();
	toasts = [...toasts, { id, message, type }];
	setTimeout(() => dismissToast(id), 4000);
}

export function dismissToast(id: string): void {
	toasts = toasts.filter((toast) => toast.id !== id);
}
