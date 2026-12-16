<script lang="ts">
	import { onMount } from 'svelte';
	import '../app.css';
	import Sidebar from '#lib/components/Sidebar.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import ToastHost from '#lib/components/ToastHost.svelte';
	import { initTheme } from '#lib/theme.svelte.ts';

	let { data, children } = $props();

	onMount(initTheme);
</script>

{#if data.user}
	<div class="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 md:flex-row">
		<Sidebar user={data.user} categories={data.categories} />
		<main class="min-w-0 flex-1">
			{@render children()}
		</main>
	</div>
{:else}
	<div class="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100">
		<div class="fixed right-3 top-3 z-40">
			<ThemeToggle compact />
		</div>
		{@render children()}
	</div>
{/if}

<ToastHost />
