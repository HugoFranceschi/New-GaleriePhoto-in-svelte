<script lang="ts">
	import { ChevronLeft, ChevronRight } from '@lucide/svelte';

	let {
		page,
		pageCount,
		total,
		perPage,
		onChange
	}: {
		page: number;
		pageCount: number;
		total: number;
		perPage: number;
		onChange: (page: number) => void;
	} = $props();

	const first = $derived(total === 0 ? 0 : (page - 1) * perPage + 1);
	const last = $derived(Math.min(page * perPage, total));

	function pages(): number[] {
		return Array.from({ length: pageCount }, (_, index) => index + 1);
	}
</script>

<nav
	class="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600 dark:text-neutral-300"
	aria-label="Pagination"
>
	<span class="text-xs text-slate-500 dark:text-neutral-400">
		{first}–{last} sur {total} fichier{total > 1 ? 's' : ''}
	</span>

	<div class="flex flex-wrap items-center gap-1">
		<button
			type="button"
			onclick={() => onChange(page - 1)}
			disabled={page <= 1}
			class="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
			aria-label="Page précédente"
		>
			<ChevronLeft class="h-4 w-4" />
			<span class="hidden sm:inline">Précédent</span>
		</button>

		{#each pages() as item (item)}
			<button
				type="button"
				onclick={() => onChange(item)}
				aria-current={item === page ? 'page' : undefined}
				class="min-w-8 rounded-lg border px-2.5 py-1.5 text-xs font-medium {item === page
					? 'border-blue-600 bg-blue-600 text-white'
					: 'border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-900'}"
			>
				{item}
			</button>
		{/each}

		<button
			type="button"
			onclick={() => onChange(page + 1)}
			disabled={page >= pageCount}
			class="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
			aria-label="Page suivante"
		>
			<span class="hidden sm:inline">Suivant</span>
			<ChevronRight class="h-4 w-4" />
		</button>
	</div>
</nav>
