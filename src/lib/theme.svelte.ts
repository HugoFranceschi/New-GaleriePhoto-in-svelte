const STORAGE_KEY = 'drive-theme';

let dark = $state(false);
let ready = false;

export function isDark(): boolean {
	return dark;
}

function apply() {
	document.documentElement.classList.toggle('dark', dark);
}

export function initTheme() {
	if (ready || typeof document === 'undefined') return;
	ready = true;
	dark = document.documentElement.classList.contains('dark');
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
