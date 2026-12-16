const STORAGE_KEY = 'drive-theme';

let dark = $state(false);
let ready = false;

export function isDark(): boolean {
	return dark;
}

function readStored(): boolean | null {
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === 'dark') return true;
		if (stored === 'light') return false;
	} catch {
		// Storage can be blocked: ignore it.
	}
	return null;
}

function apply() {
	document.documentElement.classList.toggle('dark', dark);
	document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export function initTheme() {
	if (ready || typeof document === 'undefined') return;
	ready = true;
	dark = readStored() ?? window.matchMedia('(prefers-color-scheme: dark)').matches;
	apply();
}

export function toggleTheme() {
	dark = !dark;
	apply();
	try {
		localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
	} catch {
		// Storage can be blocked: the theme still applies for this session.
	}
}
