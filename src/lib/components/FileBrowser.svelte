<script lang="ts">
	import { Download, FolderClosed, Pencil, Share2, Upload } from '@lucide/svelte';
	import type { Category, FileItem, Folder } from '#lib/types.ts';
	import { fileKind, formatDate, formatSize, isPreviewable } from '#lib/format.ts';
	import FileIcon from './FileIcon.svelte';
	import ImageThumb from './ImageThumb.svelte';

	let {
		folders,
		files,
		categories,
		view,
		selected,
		emptyHint = 'Glissez des fichiers ici, ou utilisez les boutons d’importation.',
		onToggle,
		onToggleAll,
		onOpenFolder,
		onOpenFile,
		onSetCategory,
		onShare,
		onDownload,
		onRename,
		onUpload
	}: {
		folders: Folder[];
		files: FileItem[];
		categories: Category[];
		view: 'list' | 'grid';
		selected: string[];
		emptyHint?: string;
		onToggle: (key: string) => void;
		onToggleAll: (value: boolean) => void;
		onOpenFolder: (id: string) => void;
		onOpenFile: (file: FileItem) => void;
		onSetCategory: (type: 'file' | 'folder', id: string, categoryId: string | null) => void;
		onShare: (type: 'file' | 'folder', id: string) => void;
		onDownload: (type: 'file' | 'folder', id: string) => void;
		onRename: (type: 'file' | 'folder', id: string, name: string) => void;
		onUpload: (entries: { file: File; path: string }[]) => void;
	} = $props();

	let dragging = $state(false);
	let picker = $state<string | null>(null);

	const total = $derived(folders.length + files.length);
	const allSelected = $derived(total > 0 && selected.length === total);

	function categoryOf(categoryId: string | null): Category | undefined {
		return categories.find((category) => category.id === categoryId);
	}

	function categoryFor(type: 'file' | 'folder', id: string): string | null {
		if (type === 'file') return files.find((file) => file.id === id)?.category_id ?? null;
		return folders.find((folder) => folder.id === id)?.category_id ?? null;
	}

	function fileFromEntry(entry: FileSystemFileEntry): Promise<File> {
		return new Promise((resolve, reject) => entry.file(resolve, reject));
	}

	async function walkEntry(
		entry: FileSystemEntry,
		prefix: string,
		out: { file: File; path: string }[]
	): Promise<void> {
		if (entry.isFile) {
			const file = await fileFromEntry(entry as FileSystemFileEntry);
			out.push({ file, path: prefix ? `${prefix}/${entry.name}` : entry.name });
			return;
		}
		const directory = entry as FileSystemDirectoryEntry;
		const reader = directory.createReader();
		const children: FileSystemEntry[] = [];
		while (true) {
			const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
			if (batch.length === 0) break;
			children.push(...batch);
		}
		const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
		for (const child of children) await walkEntry(child, nextPrefix, out);
	}

	async function collect(transfer: DataTransfer): Promise<{ file: File; path: string }[]> {
		const items = Array.from(transfer.items ?? []);
		const entries = items
			.map((item) => (item.webkitGetAsEntry ? item.webkitGetAsEntry() : null))
			.filter((entry): entry is FileSystemEntry => Boolean(entry));

		if (entries.length === 0) {
			return Array.from(transfer.files ?? []).map((file) => ({ file, path: file.name }));
		}

		const out: { file: File; path: string }[] = [];
		for (const entry of entries) await walkEntry(entry, '', out);
		return out;
	}

	async function handleDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		if (!event.dataTransfer) return;
		const entries = await collect(event.dataTransfer);
		if (entries.length) onUpload(entries);
	}
</script>

<div
	class="relative min-h-[60vh]"
	role="region"
	aria-label="Explorateur de fichiers"
	ondragover={(event) => {
		event.preventDefault();
		dragging = true;
	}}
	ondragleave={() => (dragging = false)}
	ondrop={handleDrop}
>
	{#if dragging}
		<div
			class="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-400 bg-blue-50/80 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300"
		>
			<Upload class="mb-2 h-8 w-8" />
			<p class="font-medium">Déposez vos fichiers ou dossiers ici</p>
		</div>
	{/if}

	{#if total === 0}
		<div
			class="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-6 py-16 text-center"
		>
			<FolderClosed class="mb-3 h-10 w-10 text-slate-300 dark:text-neutral-600" />
			<p class="text-sm font-medium text-slate-600 dark:text-neutral-300">Ce dossier est vide</p>
			<p class="mt-1 max-w-sm text-sm text-slate-400 dark:text-neutral-500">{emptyHint}</p>
		</div>
	{:else if view === 'list'}
		<div class="overflow-visible rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
			<div class="flex items-center gap-3 border-b border-slate-100 dark:border-neutral-800 px-4 py-2.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
				<input
					type="checkbox"
					checked={allSelected}
					onchange={(event) => onToggleAll((event.currentTarget as HTMLInputElement).checked)}
					class="h-4 w-4 rounded border-slate-300 dark:border-neutral-700"
					aria-label="Tout sélectionner"
				/>
				<span class="flex-1">Nom</span>
				<span class="hidden w-36 md:block">Catégorie</span>
				<span class="hidden w-20 text-right sm:block">Taille</span>
				<span class="hidden w-28 lg:block">Modifié le</span>
				<span class="w-14"></span>
			</div>

			{#each folders as folder (folder.id)}
				{@const key = `folder:${folder.id}`}
				<div
					class="group flex items-center gap-3 border-b border-slate-100 dark:border-neutral-800 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-neutral-900"
					onclick={() => onOpenFolder(folder.id)}
					onkeydown={(event) => {
						if (event.key === 'Enter') onOpenFolder(folder.id);
					}}
					role="button"
					tabindex="0"
				>
					<input
						type="checkbox"
						checked={selected.includes(key)}
						onclick={(event) => event.stopPropagation()}
						onchange={() => onToggle(key)}
						class="h-4 w-4 rounded border-slate-300 dark:border-neutral-700"
						aria-label="Sélectionner {folder.name}"
					/>
					<div class="flex min-w-0 flex-1 items-center gap-2">
						<FolderClosed class="h-5 w-5 shrink-0 text-amber-500" />
						<span class="truncate text-sm font-medium text-slate-800 dark:text-neutral-100">{folder.name}</span>
					</div>
					<div class="relative hidden w-36 md:block">
						<button
							onclick={(event) => {
								event.stopPropagation();
								picker = picker === key ? null : key;
							}}
							class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 dark:border-neutral-800 px-2 py-0.5 text-xs text-slate-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-900"
						>
							{#if categoryOf(folder.category_id)}
								<span
									class="h-2 w-2 shrink-0 rounded-full"
									style="background-color: {categoryOf(folder.category_id)?.color}"
								></span>
								<span class="truncate">{categoryOf(folder.category_id)?.name}</span>
							{:else}
								<span class="text-slate-400 dark:text-neutral-500">+ Catégorie</span>
							{/if}
						</button>
						{#if picker === key}
							<div class="absolute left-0 top-7 z-30 w-44 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1 shadow-lg">
								<button
									class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-slate-500 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-900"
									onclick={(event) => {
										event.stopPropagation();
										picker = null;
										onSetCategory('folder', folder.id, null);
									}}
								>
									Aucune
								</button>
								{#each categories as category (category.id)}
									<button
										class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900"
										onclick={(event) => {
											event.stopPropagation();
											picker = null;
											onSetCategory('folder', folder.id, category.id);
										}}
									>
										<span class="h-2 w-2 rounded-full" style="background-color: {category.color}"></span>
										{category.name}
									</button>
								{/each}
							</div>
						{/if}
					</div>
					<span class="hidden w-20 text-right text-xs text-slate-400 dark:text-neutral-500 sm:block">—</span>
					<span class="hidden w-28 text-xs text-slate-400 dark:text-neutral-500 lg:block">{formatDate(folder.created_at)}</span>
					<div class="flex items-center gap-0.5">
						<button
							onclick={(event) => {
								event.stopPropagation();
								onRename('folder', folder.id, folder.name);
							}}
							class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:bg-white dark:hover:bg-neutral-900 hover:text-slate-700 dark:hover:text-neutral-200"
							title="Renommer"
							aria-label="Renommer {folder.name}"
						>
							<Pencil class="h-4 w-4" />
						</button>
						<button
							onclick={(event) => {
								event.stopPropagation();
								onDownload('folder', folder.id);
							}}
							class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:bg-white dark:hover:bg-neutral-900 hover:text-slate-700 dark:hover:text-neutral-200"
							title="Télécharger le dossier (ZIP)"
							aria-label="Télécharger {folder.name}"
						>
							<Download class="h-4 w-4" />
						</button>
						<button
							onclick={(event) => {
								event.stopPropagation();
								onShare('folder', folder.id);
							}}
							class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:bg-white dark:hover:bg-neutral-900 hover:text-slate-700 dark:hover:text-neutral-200"
							title="Partager"
							aria-label="Partager {folder.name}"
						>
							<Share2 class="h-4 w-4" />
						</button>
					</div>
				</div>
			{/each}

			{#each files as file (file.id)}
				{@const key = `file:${file.id}`}
				<div
					class="group flex items-center gap-3 border-b border-slate-100 dark:border-neutral-800 px-4 py-2.5 last:border-0 hover:bg-slate-50 dark:hover:bg-neutral-900"
					onclick={() => onOpenFile(file)}
					onkeydown={(event) => {
						if (event.key === 'Enter') onOpenFile(file);
					}}
					role="button"
					tabindex="0"
				>
					<input
						type="checkbox"
						checked={selected.includes(key)}
						onclick={(event) => event.stopPropagation()}
						onchange={() => onToggle(key)}
						class="h-4 w-4 rounded border-slate-300 dark:border-neutral-700"
						aria-label="Sélectionner {file.name}"
					/>
					<div class="flex min-w-0 flex-1 items-center gap-2">
						{#if fileKind(file.mime_type, file.name) === 'image'}
							<ImageThumb
								src="/api/files/{file.id}"
								alt={file.name}
								size="sm"
								class="h-7 w-7 shrink-0 rounded object-cover ring-1 ring-slate-200 dark:ring-neutral-800"
							/>
						{:else}
							<FileIcon kind={fileKind(file.mime_type, file.name)} />
						{/if}
						<span class="truncate text-sm text-slate-800 dark:text-neutral-100">{file.name}</span>
						{#if isPreviewable(file.mime_type, file.name)}
							<span class="hidden rounded bg-slate-100 dark:bg-neutral-900 px-1.5 py-0.5 text-[10px] text-slate-500 dark:text-neutral-400 xl:inline">
								aperçu
							</span>
						{/if}
					</div>
					<div class="relative hidden w-36 md:block">
						<button
							onclick={(event) => {
								event.stopPropagation();
								picker = picker === key ? null : key;
							}}
							class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 dark:border-neutral-800 px-2 py-0.5 text-xs text-slate-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-900"
						>
							{#if categoryOf(file.category_id)}
								<span
									class="h-2 w-2 shrink-0 rounded-full"
									style="background-color: {categoryOf(file.category_id)?.color}"
								></span>
								<span class="truncate">{categoryOf(file.category_id)?.name}</span>
							{:else}
								<span class="text-slate-400 dark:text-neutral-500">+ Catégorie</span>
							{/if}
						</button>
						{#if picker === key}
							<div class="absolute left-0 top-7 z-30 w-44 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1 shadow-lg">
								<button
									class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-slate-500 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-900"
									onclick={(event) => {
										event.stopPropagation();
										picker = null;
										onSetCategory('file', file.id, null);
									}}
								>
									Aucune
								</button>
								{#each categories as category (category.id)}
									<button
										class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900"
										onclick={(event) => {
											event.stopPropagation();
											picker = null;
											onSetCategory('file', file.id, category.id);
										}}
									>
										<span class="h-2 w-2 rounded-full" style="background-color: {category.color}"></span>
										{category.name}
									</button>
								{/each}
							</div>
						{/if}
					</div>
					<span class="hidden w-20 text-right text-xs text-slate-400 dark:text-neutral-500 sm:block">{formatSize(file.size)}</span>
					<span class="hidden w-28 text-xs text-slate-400 dark:text-neutral-500 lg:block">{formatDate(file.created_at)}</span>
					<div class="flex items-center gap-0.5">
						<button
							onclick={(event) => {
								event.stopPropagation();
								onRename('file', file.id, file.name);
							}}
							class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:bg-white dark:hover:bg-neutral-900 hover:text-slate-700 dark:hover:text-neutral-200"
							title="Renommer"
							aria-label="Renommer {file.name}"
						>
							<Pencil class="h-4 w-4" />
						</button>
						<button
							onclick={(event) => {
								event.stopPropagation();
								onDownload('file', file.id);
							}}
							class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:bg-white dark:hover:bg-neutral-900 hover:text-slate-700 dark:hover:text-neutral-200"
							title="Télécharger"
							aria-label="Télécharger {file.name}"
						>
							<Download class="h-4 w-4" />
						</button>
						<button
							onclick={(event) => {
								event.stopPropagation();
								onShare('file', file.id);
							}}
							class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:bg-white dark:hover:bg-neutral-900 hover:text-slate-700 dark:hover:text-neutral-200"
							title="Partager"
							aria-label="Partager {file.name}"
						>
							<Share2 class="h-4 w-4" />
						</button>
					</div>
				</div>
			{/each}
		</div>
	{:else}
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
			{#each folders as folder (folder.id)}
				{@const key = `folder:${folder.id}`}
				<div class="group relative rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 hover:border-blue-300 dark:hover:border-blue-700">
					<div class="flex items-start justify-between">
						<input
							type="checkbox"
							checked={selected.includes(key)}
							onchange={() => onToggle(key)}
							class="h-4 w-4 rounded border-slate-300 dark:border-neutral-700"
							aria-label="Sélectionner {folder.name}"
						/>
						<div class="flex items-center gap-0.5">
							<button
								onclick={() => onRename('folder', folder.id, folder.name)}
								class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:text-slate-700 dark:hover:text-neutral-200"
								title="Renommer"
								aria-label="Renommer {folder.name}"
							>
								<Pencil class="h-4 w-4" />
							</button>
							<button
								onclick={() => onDownload('folder', folder.id)}
								class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:text-slate-700 dark:hover:text-neutral-200"
								title="Télécharger le dossier (ZIP)"
								aria-label="Télécharger {folder.name}"
							>
								<Download class="h-4 w-4" />
							</button>
							<button
								onclick={() => onShare('folder', folder.id)}
								class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:text-slate-700 dark:hover:text-neutral-200"
								title="Partager"
								aria-label="Partager {folder.name}"
							>
								<Share2 class="h-4 w-4" />
							</button>
						</div>
					</div>
					<button class="mt-2 flex w-full flex-col items-center gap-2" onclick={() => onOpenFolder(folder.id)}>
						<FolderClosed class="h-10 w-10 text-amber-500" />
						<span class="w-full truncate text-center text-sm font-medium text-slate-800 dark:text-neutral-100">{folder.name}</span>
					</button>
					<div class="mt-2 flex justify-center">
						<button
							onclick={() => (picker = picker === key ? null : key)}
							class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-neutral-800 px-2 py-0.5 text-xs text-slate-600 dark:text-neutral-300"
						>
							{#if categoryOf(folder.category_id)}
								<span
									class="h-2 w-2 rounded-full"
									style="background-color: {categoryOf(folder.category_id)?.color}"
								></span>
								{categoryOf(folder.category_id)?.name}
							{:else}
								<span class="text-slate-400 dark:text-neutral-500">+ Catégorie</span>
							{/if}
						</button>
						{#if picker === key}
							<div class="absolute bottom-2 left-1/2 z-30 w-44 -translate-x-1/2 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1 shadow-lg">
								<button
									class="flex w-full items-center rounded px-2 py-1 text-left text-xs text-slate-500 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-900"
									onclick={() => {
										picker = null;
										onSetCategory('folder', folder.id, null);
									}}
								>
									Aucune
								</button>
								{#each categories as category (category.id)}
									<button
										class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900"
										onclick={() => {
											picker = null;
											onSetCategory('folder', folder.id, category.id);
										}}
									>
										<span class="h-2 w-2 rounded-full" style="background-color: {category.color}"></span>
										{category.name}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			{/each}

			{#each files as file (file.id)}
				{@const key = `file:${file.id}`}
				<div class="group relative rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-3 hover:border-blue-300 dark:hover:border-blue-700">
					<div class="flex items-start justify-between">
						<input
							type="checkbox"
							checked={selected.includes(key)}
							onchange={() => onToggle(key)}
							class="h-4 w-4 rounded border-slate-300 dark:border-neutral-700"
							aria-label="Sélectionner {file.name}"
						/>
						<div class="flex items-center gap-0.5">
							<button
								onclick={() => onRename('file', file.id, file.name)}
								class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:text-slate-700 dark:hover:text-neutral-200"
								title="Renommer"
								aria-label="Renommer {file.name}"
							>
								<Pencil class="h-4 w-4" />
							</button>
							<button
								onclick={() => onDownload('file', file.id)}
								class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:text-slate-700 dark:hover:text-neutral-200"
								title="Télécharger"
								aria-label="Télécharger {file.name}"
							>
								<Download class="h-4 w-4" />
							</button>
							<button
								onclick={() => onShare('file', file.id)}
								class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:text-slate-700 dark:hover:text-neutral-200"
								title="Partager"
								aria-label="Partager {file.name}"
							>
								<Share2 class="h-4 w-4" />
							</button>
						</div>
					</div>
					<button class="mt-2 flex w-full flex-col items-center gap-2" onclick={() => onOpenFile(file)}>
						{#if fileKind(file.mime_type, file.name) === 'image'}
							<ImageThumb
								src="/api/files/{file.id}"
								alt={file.name}
								class="h-24 w-full rounded-lg object-cover ring-1 ring-slate-200 dark:ring-neutral-800"
							/>
						{:else}
							<FileIcon kind={fileKind(file.mime_type, file.name)} size="md" />
						{/if}
						<span class="w-full truncate text-center text-sm text-slate-800 dark:text-neutral-100">{file.name}</span>
						<span class="text-[11px] text-slate-400 dark:text-neutral-500">{formatSize(file.size)}</span>
					</button>
					<div class="mt-2 flex justify-center">
						<button
							onclick={() => (picker = picker === key ? null : key)}
							class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-neutral-800 px-2 py-0.5 text-xs text-slate-600 dark:text-neutral-300"
						>
							{#if categoryOf(file.category_id)}
								<span
									class="h-2 w-2 rounded-full"
									style="background-color: {categoryOf(file.category_id)?.color}"
								></span>
								{categoryOf(file.category_id)?.name}
							{:else}
								<span class="text-slate-400 dark:text-neutral-500">+ Catégorie</span>
							{/if}
						</button>
						{#if picker === key}
							<div class="absolute bottom-2 left-1/2 z-30 w-44 -translate-x-1/2 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-1 shadow-lg">
								<button
									class="flex w-full items-center rounded px-2 py-1 text-left text-xs text-slate-500 dark:text-neutral-400 hover:bg-slate-50 dark:hover:bg-neutral-900"
									onclick={() => {
										picker = null;
										onSetCategory('file', file.id, null);
									}}
								>
									Aucune
								</button>
								{#each categories as category (category.id)}
									<button
										class="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900"
										onclick={() => {
											picker = null;
											onSetCategory('file', file.id, category.id);
										}}
									>
										<span class="h-2 w-2 rounded-full" style="background-color: {category.color}"></span>
										{category.name}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
