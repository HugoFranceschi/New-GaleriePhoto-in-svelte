<script lang="ts">
	import { Moon, Sun } from '@lucide/svelte';
	import { isDark, toggleTheme } from '#lib/theme.svelte.ts';

	let { compact = false, class: className = '' }: { compact?: boolean; class?: string } = $props();

	const dark = $derived(isDark());
	const label = $derived(dark ? 'Mode clair' : 'Mode sombre');
</script>

<button
	type="button"
	onclick={toggleTheme}
	class="inline-flex items-center gap-2 rounded-lg text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-900 dark:hover:text-neutral-100 {compact
		? 'border border-slate-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-950'
		: 'px-2 py-1.5'} {className}"
	title={label}
	aria-label={dark ? 'Activer le mode clair' : 'Activer le mode sombre'}
	aria-pressed={dark}
>
	{#if dark}
		<Sun class="h-4 w-4" />
	{:else}
		<Moon class="h-4 w-4" />
	{/if}
	{#if !compact}<span>{label}</span>{/if}
</button>
