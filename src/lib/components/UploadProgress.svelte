<script lang="ts">
	import { AlertCircle, Check, Loader2, Upload } from '@lucide/svelte';
	import type { UploadItem } from '#lib/types.ts';

	let { items }: { items: UploadItem[] } = $props();

	const done = $derived(items.filter((item) => item.status === 'done').length);
</script>

{#if items.length > 0}
	<div
		class="fixed inset-x-3 bottom-24 z-40 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 shadow-xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-72"
	>
		<div class="mb-2 flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-neutral-100">
			<Upload class="h-4 w-4 text-blue-600 dark:text-blue-400" />
			<span class="flex-1">Import en cours</span>
			<span class="text-xs text-slate-500 dark:text-neutral-400">{done}/{items.length}</span>
		</div>
		<ul class="max-h-48 space-y-1 overflow-y-auto">
			{#each items as item (item.id)}
				<li class="flex items-center gap-2 text-xs">
					{#if item.status === 'done'}
						<Check class="h-3.5 w-3.5 shrink-0 text-emerald-600" />
					{:else if item.status === 'error'}
						<AlertCircle class="h-3.5 w-3.5 shrink-0 text-red-500" />
					{:else if item.status === 'running'}
						<Loader2 class="h-3.5 w-3.5 shrink-0 animate-spin text-blue-600 dark:text-blue-400" />
					{:else}
						<span class="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300 dark:border-neutral-700"></span>
					{/if}
					<span class="truncate text-slate-600 dark:text-neutral-300" title={item.label}>{item.label}</span>
					{#if item.status === 'error' && item.message}
						<span class="shrink-0 text-red-500" title={item.message}>erreur</span>
					{:else if item.status === 'done' && item.message}
						<span class="shrink-0 text-slate-400" title={item.message}>doublon</span>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
{/if}
