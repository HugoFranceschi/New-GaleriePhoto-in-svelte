<script lang="ts">
	import { ChevronRight, Download, FolderClosed, Share2 } from '@lucide/svelte';
	import { formatDate, formatSize, fileKind, isPreviewable } from '#lib/format.ts';
	import FileIcon from '#lib/components/FileIcon.svelte';
	import Pagination from '#lib/components/Pagination.svelte';

	let { data } = $props();

	const PER_PAGE = 25;
	let page = $state(1);
	const pageCount = $derived(Math.max(1, Math.ceil(data.files.length / PER_PAGE)));
	const currentPage = $derived(Math.min(page, pageCount));
	const pagedFiles = $derived(
		data.files.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE)
	);

	$effect(() => {
		data.folder?.id;
		page = 1;
	});

	function goToPage(next: number) {
		page = Math.min(Math.max(1, next), pageCount);
	}

	const rootName = $derived(data.kind === 'file' ? (data.file?.name ?? '') : (data.root?.name ?? ''));
	const filePreviewable = $derived(
		data.kind === 'file' && data.file ? isPreviewable(data.file.mime_type, data.file.name) : false
	);
</script>

<div class="mx-auto max-w-4xl px-3 py-6 sm:px-6 sm:py-10">
	<div class="mb-4 flex items-center gap-2 text-sm text-slate-500 dark:text-neutral-400">
		<Share2 class="h-4 w-4" />
		<span>Dossier partagé en lecture seule</span>
	</div>

	<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<h1 class="min-w-0 truncate text-xl font-semibold text-slate-900 dark:text-neutral-100 sm:text-2xl">{rootName}</h1>
		{#if data.kind === 'folder' && data.folder}
			<a
				href="/s/{data.token}/download?folder={data.folder.id}"
				class="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
			>
				<Download class="h-4 w-4" /> Télécharger le dossier (ZIP)
			</a>
		{/if}
	</div>

	{#if data.kind === 'file' && data.file}
		{#if filePreviewable}
			<div class="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-black dark:border-neutral-800">
				{#if fileKind(data.file.mime_type, data.file.name) === 'video'}
					<!-- svelte-ignore a11y_media_has_caption -->
					<video
						controls
						preload="metadata"
						playsinline
						src="/s/{data.token}/file/{data.file.id}"
						class="max-h-[75dvh] w-full"
					></video>
				{:else if fileKind(data.file.mime_type, data.file.name) === 'image'}
					<img
						src="/s/{data.token}/file/{data.file.id}"
						alt={data.file.name}
						class="max-h-[75dvh] w-full object-contain"
					/>
				{:else}
					<iframe
						src="/s/{data.token}/file/{data.file.id}"
						title={data.file.name}
						class="h-[75dvh] w-full bg-white"
					></iframe>
				{/if}
			</div>
		{/if}
		<div class="mt-4 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 sm:p-5">
			<div class="flex items-center gap-3">
				<FileIcon kind={fileKind(data.file.mime_type, data.file.name)} />
				<div class="min-w-0 flex-1">
					<p class="truncate font-medium text-slate-900 dark:text-neutral-100">{data.file.name}</p>
					<p class="text-xs text-slate-500 dark:text-neutral-400">
						{formatSize(data.file.size)} · {formatDate(data.file.created_at)}
					</p>
				</div>
				<a
					href="/s/{data.token}/file/{data.file.id}?download=1"
					class="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
				>
					<Download class="h-4 w-4" /> Télécharger
				</a>
			</div>
		</div>
	{:else}
		<nav class="mb-4 flex flex-wrap items-center gap-1 text-sm text-slate-500 dark:text-neutral-400">
			<a class="rounded px-1 hover:text-blue-600 dark:hover:text-blue-400" href="/s/{data.token}">{data.root?.name}</a>
			{#each data.breadcrumb as crumb (crumb.id)}
				<ChevronRight class="h-3.5 w-3.5" />
				<a class="rounded px-1 hover:text-blue-600 dark:hover:text-blue-400" href="/s/{data.token}?folder={crumb.id}">{crumb.name}</a>
			{/each}
		</nav>

		<div class="overflow-hidden rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
			{#if data.folders.length === 0 && data.files.length === 0}
				<p class="px-5 py-10 text-center text-sm text-slate-500 dark:text-neutral-400">Ce dossier est vide.</p>
			{/if}

			{#each data.folders as folder (folder.id)}
				<a
					href="/s/{data.token}?folder={folder.id}"
					class="flex items-center gap-3 border-b border-slate-100 dark:border-neutral-800 px-3 py-3 hover:bg-slate-50 dark:hover:bg-neutral-900 sm:px-5"
				>
					<FolderClosed class="h-5 w-5 text-amber-500" />
					<span class="flex-1 truncate text-sm font-medium text-slate-800 dark:text-neutral-100">{folder.name}</span>
					<span class="text-xs text-slate-400 dark:text-neutral-500">Dossier</span>
				</a>
			{/each}

			{#each pagedFiles as file (file.id)}
				<div class="flex items-center gap-3 border-b border-slate-100 dark:border-neutral-800 px-3 py-3 last:border-0 sm:px-5">
					<FileIcon kind={fileKind(file.mime_type, file.name)} />
					<div class="min-w-0 flex-1">
						{#if isPreviewable(file.mime_type, file.name)}
							<a
								href="/s/{data.token}/file/{file.id}"
								target="_blank"
								rel="noopener"
								class="block truncate text-sm font-medium text-slate-800 hover:underline dark:text-neutral-100"
								>{file.name}</a
							>
						{:else}
							<p class="truncate text-sm font-medium text-slate-800 dark:text-neutral-100">{file.name}</p>
						{/if}
						<p class="text-xs text-slate-400 dark:text-neutral-500">{formatSize(file.size)} · {formatDate(file.created_at)}</p>
					</div>
					<a
						href="/s/{data.token}/file/{file.id}?download=1"
						class="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-neutral-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900"
					>
						<Download class="h-3.5 w-3.5" /> Télécharger
					</a>
				</div>
			{/each}
		</div>

		{#if pageCount > 1}
			<Pagination
				page={currentPage}
				{pageCount}
				total={data.files.length}
				perPage={PER_PAGE}
				onChange={goToPage}
			/>
		{/if}
	{/if}
</div>
