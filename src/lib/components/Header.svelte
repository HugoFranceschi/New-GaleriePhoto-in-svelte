<script lang="ts">
	import { CalendarDays, ChevronRight, FolderPlus, FolderUp, LayoutGrid, List, Upload, X } from '@lucide/svelte';
	import type { BreadcrumbItem } from '#lib/types.ts';

	let {
		breadcrumb,
		categoryName,
		view,
		onViewChange,
		onNewFolder,
		onUpload,
		dateFrom,
		dateTo,
		onDateFromChange,
		onDateToChange,
		onClearDates
	}: {
		breadcrumb: BreadcrumbItem[];
		categoryName: string | null;
		view: 'list' | 'grid';
		onViewChange: (view: 'list' | 'grid') => void;
		dateFrom: string;
		dateTo: string;
		onDateFromChange: (value: string) => void;
		onDateToChange: (value: string) => void;
		onClearDates: () => void;
		onNewFolder: (name: string) => Promise<boolean>;
		onUpload: (entries: { file: File; path: string }[]) => Promise<void> | void;
	} = $props();

	let newFolderOpen = $state(false);
	let folderName = $state('');
	let creating = $state(false);

	function directoryInput(node: HTMLInputElement) {
		node.setAttribute('webkitdirectory', '');
		node.setAttribute('directory', '');
		return {};
	}

	async function submitFolder(event: SubmitEvent) {
		event.preventDefault();
		if (creating) return;
		const name = folderName.trim();
		if (!name) return;
		creating = true;
		const ok = await onNewFolder(name);
		creating = false;
		if (ok) {
			folderName = '';
			newFolderOpen = false;
		}
	}

	function handleInput(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const entries = Array.from(input.files ?? []).map((file) => ({
			file,
			path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
		}));
		input.value = '';
		if (entries.length) onUpload(entries);
	}

	const title = $derived(categoryName ?? breadcrumb.at(-1)?.name ?? 'Tous les fichiers');
	const subtitle = $derived(
		categoryName ? 'Éléments classés dans cette catégorie' : 'Vos fichiers et dossiers'
	);
</script>

<header class="border-b border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-3 sm:px-6 sm:py-4">
	<div class="mb-2 flex flex-wrap items-center gap-1 text-xs text-slate-500 dark:text-neutral-400 sm:mb-3 sm:text-sm">
		{#each breadcrumb as crumb, index (crumb.id ?? 'root')}
			{#if index > 0}
				<ChevronRight class="h-3.5 w-3.5 text-slate-300 dark:text-neutral-600" />
			{/if}
			{#if index === breadcrumb.length - 1}
				<span class="font-medium text-slate-800 dark:text-neutral-100">{crumb.name}</span>
			{:else}
				<a class="rounded px-1 hover:text-blue-600 dark:hover:text-blue-400" href={crumb.id ? `/folder/${crumb.id}` : '/'}>{crumb.name}</a>
			{/if}
		{/each}
		{#if categoryName}
			<ChevronRight class="h-3.5 w-3.5 text-slate-300 dark:text-neutral-600" />
			<span class="font-medium text-slate-800 dark:text-neutral-100">{categoryName}</span>
		{/if}
	</div>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="min-w-0">
			<h1 class="truncate text-lg font-semibold text-slate-900 dark:text-neutral-100 sm:text-xl">{title}</h1>
			<p class="text-xs text-slate-500 dark:text-neutral-400">{subtitle}</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<div
				class="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs text-slate-500 dark:border-neutral-800 dark:text-neutral-400"
				role="group"
				aria-label="Filtrer par date"
			>
				<CalendarDays class="h-4 w-4 shrink-0" />
				<label class="flex items-center gap-1">
					Du
					<input
						type="date"
						value={dateFrom}
						max={dateTo || undefined}
						onchange={(event) =>
							onDateFromChange((event.currentTarget as HTMLInputElement).value)}
						class="rounded border border-slate-200 bg-transparent px-1.5 py-0.5 text-xs text-slate-700 outline-none focus:border-blue-500 dark:border-neutral-800 dark:text-neutral-200"
						aria-label="Date de début"
					/>
				</label>
				<label class="flex items-center gap-1">
					Au
					<input
						type="date"
						value={dateTo}
						min={dateFrom || undefined}
						onchange={(event) =>
							onDateToChange((event.currentTarget as HTMLInputElement).value)}
						class="rounded border border-slate-200 bg-transparent px-1.5 py-0.5 text-xs text-slate-700 outline-none focus:border-blue-500 dark:border-neutral-800 dark:text-neutral-200"
						aria-label="Date de fin"
					/>
				</label>
				{#if dateFrom || dateTo}
					<button
						type="button"
						onclick={onClearDates}
						class="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-neutral-500 dark:hover:bg-neutral-900 dark:hover:text-neutral-200"
						title="Effacer le filtre de date"
						aria-label="Effacer le filtre de date"
					>
						<X class="h-3.5 w-3.5" />
					</button>
				{/if}
			</div>

			{#if newFolderOpen}
									<form class="flex items-center gap-2" onsubmit={submitFolder}>
					<input
						bind:value={folderName}
						placeholder="Nom du dossier"
						class="w-32 rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-1.5 text-sm outline-none focus:border-blue-500 sm:w-48"
					/>
					<button
						type="submit"
						disabled={creating}
						class="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-700"
					>
						Créer
					</button>
					<button
						type="button"
						onclick={() => (newFolderOpen = false)}
						class="rounded-lg px-2 py-1.5 text-sm text-slate-500 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-900"
					>
						Annuler
					</button>
				</form>
			{:else}
				<button
					onclick={() => (newFolderOpen = true)}
					class="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-neutral-800 px-2.5 py-1.5 text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900 sm:px-3"
					title="Nouveau dossier"
					aria-label="Nouveau dossier"
				>
					<FolderPlus class="h-4 w-4" /> <span class="hidden sm:inline">Nouveau dossier</span>
				</button>
			{/if}

			<label
				class="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-2.5 py-1.5 text-sm font-medium text-white hover:bg-blue-700 sm:px-3"
				title="Importer des fichiers"
			>
				<Upload class="h-4 w-4" /> <span class="hidden sm:inline">Importer des fichiers</span>
				<input type="file" multiple class="sr-only" onchange={handleInput} />
			</label>
			<label
				class="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 dark:border-neutral-800 px-2.5 py-1.5 text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900 sm:px-3"
				title="Importer un dossier"
			>
				<FolderUp class="h-4 w-4" /> <span class="hidden sm:inline">Importer un dossier</span>
				<input type="file" multiple class="sr-only" use:directoryInput onchange={handleInput} />
			</label>

			<div class="ml-1 flex rounded-lg border border-slate-200 dark:border-neutral-800 p-0.5">
				<button
					onclick={() => onViewChange('list')}
					class="rounded-md p-1.5 {view === 'list' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-900'}"
					title="Vue liste"
					aria-label="Vue liste"
				>
					<List class="h-4 w-4" />
				</button>
				<button
					onclick={() => onViewChange('grid')}
					class="rounded-md p-1.5 {view === 'grid' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-900'}"
					title="Vue grille"
					aria-label="Vue grille"
				>
					<LayoutGrid class="h-4 w-4" />
				</button>
			</div>
		</div>
	</div>

</header>
