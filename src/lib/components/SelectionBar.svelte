<script lang="ts">
	import { Download, Tag, Trash2, X } from '@lucide/svelte';
	import type { Category } from '#lib/types.ts';

	let {
		count,
		categories,
		onCategory,
		onDownload,
		onDelete,
		onClear
	}: {
		count: number;
		categories: Category[];
		onCategory: (categoryId: string | null) => void;
		onDownload: () => void;
		onDelete: () => void;
		onClear: () => void;
	} = $props();

	let categoryId = $state('');
</script>

<div class="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-2 sm:bottom-6">
	<div
		class="pointer-events-auto flex w-full max-w-md flex-wrap items-center justify-center gap-2 rounded-2xl bg-neutral-900 px-2.5 py-2 text-white shadow-xl sm:w-auto sm:max-w-none sm:flex-nowrap sm:gap-3 sm:px-3"
	>
		<div class="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
			<span class="px-1 text-xs font-medium sm:text-sm">
				{count}
				élément{count > 1 ? 's' : ''} sélectionné{count > 1 ? 's' : ''}
			</span>
			<button
				onclick={onClear}
				class="rounded-lg p-1.5 text-slate-300 hover:bg-neutral-800 hover:text-white sm:hidden"
				title="Annuler la sélection"
				aria-label="Annuler la sélection"
			>
				<X class="h-4 w-4" />
			</button>
		</div>

		<div class="flex items-center gap-1 rounded-lg bg-neutral-800 px-2 py-1">
			<Tag class="hidden h-3.5 w-3.5 text-slate-300 sm:block" />
			<select
				bind:value={categoryId}
				onchange={() => {
					onCategory(categoryId || null);
					categoryId = '';
				}}
				class="max-w-[9rem] bg-neutral-800 text-xs text-white outline-none sm:max-w-none sm:text-sm"
				aria-label="Changer la catégorie"
			>
				<option value="">Catégorie…</option>
				{#each categories as category (category.id)}
					<option value={category.id}>{category.name}</option>
				{/each}
			</select>
		</div>

		<button
			onclick={onDownload}
			class="inline-flex items-center gap-1.5 rounded-lg bg-neutral-700 px-2.5 py-1.5 text-xs font-medium hover:bg-neutral-600 sm:text-sm"
			title="Télécharger en ZIP"
			aria-label="Télécharger en ZIP"
		>
			<Download class="h-4 w-4" />
			<span class="hidden sm:inline">Télécharger</span>
		</button>

		<button
			onclick={onDelete}
			class="inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-2.5 py-1.5 text-xs font-medium hover:bg-red-600 sm:text-sm"
			title="Supprimer"
			aria-label="Supprimer"
		>
			<Trash2 class="h-4 w-4" />
			<span class="hidden sm:inline">Supprimer</span>
		</button>

		<button
			onclick={onClear}
			class="hidden rounded-lg p-1.5 text-slate-300 hover:bg-neutral-800 hover:text-white sm:block"
			title="Annuler la sélection"
			aria-label="Annuler la sélection"
		>
			<X class="h-4 w-4" />
		</button>
	</div>
</div>
