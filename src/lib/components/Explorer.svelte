<script lang="ts">
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';

	function uuid(): string {
		if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
			return crypto.randomUUID();
		}
		const bytes = new Uint8Array(16);
		crypto.getRandomValues(bytes);
		bytes[6] = (bytes[6] & 0x0f) | 0x40;
		bytes[8] = (bytes[8] & 0x3f) | 0x80;
		const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
		return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
	}
	import Header from './Header.svelte';
	import FileBrowser from './FileBrowser.svelte';
	import SelectionBar from './SelectionBar.svelte';
	import ConfirmModal from './ConfirmModal.svelte';
	import RenameModal from './RenameModal.svelte';
	import ShareModal from './ShareModal.svelte';
	import UploadProgress from './UploadProgress.svelte';
	import Pagination from './Pagination.svelte';
	import { pushToast } from '#lib/toasts.svelte.ts';
	import { isPreviewable } from '#lib/format.ts';
	import type { ExplorerData, FileItem, UploadItem } from '#lib/types.ts';

	let { data }: { data: ExplorerData } = $props();

	let view = $state<'list' | 'grid'>('list');
	let selected = $state<string[]>([]);
	let queue = $state<UploadItem[]>([]);
	let confirming = $state(false);
	let deleting = $state(false);
	let counts = $state({ files: 0, folders: 0 });
	let shareTarget = $state<{ type: 'file' | 'folder'; id: string; name: string } | null>(null);
	let renameTarget = $state<{ type: 'file' | 'folder'; id: string; name: string } | null>(null);
	let renaming = $state(false);
	let dateFrom = $state('');
	let dateTo = $state('');
	const PER_PAGE = 25;
	let page = $state(1);

	const categoryName = $derived(
		data.categoryId ? (data.categories.find((category) => category.id === data.categoryId)?.name ?? null) : null
	);

	onMount(() => {
		const saved = localStorage.getItem('drive-view');
		if (saved === 'grid' || saved === 'list') view = saved;
	});

	$effect(() => {
		data.folderId;
		data.categoryId;
		selected = [];
		page = 1;
	});

	function setView(next: 'list' | 'grid') {
		view = next;
		localStorage.setItem('drive-view', next);
	}

	function toggle(key: string) {
		selected = selected.includes(key) ? selected.filter((entry) => entry !== key) : [...selected, key];
	}

	function dayOf(value: string): string {
		if (!value) return '';
		const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
		const date = new Date(normalized);
		if (Number.isNaN(date.getTime())) return value.slice(0, 10);
		const pad = (part: number) => String(part).padStart(2, '0');
		return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	}

	const dateFiltered = $derived(dateFrom !== '' || dateTo !== '');
	const visibleFiles = $derived(
		dateFiltered
			? data.files.filter((file) => {
					const day = dayOf(file.created_at);
					if (dateFrom && day < dateFrom) return false;
					if (dateTo && day > dateTo) return false;
					return true;
				})
			: data.files
	);

	const pageCount = $derived(Math.max(1, Math.ceil(visibleFiles.length / PER_PAGE)));
	const currentPage = $derived(Math.min(page, pageCount));
	const pagedFiles = $derived(
		visibleFiles.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE)
	);

	function goToPage(next: number) {
		page = Math.min(Math.max(1, next), pageCount);
		selected = [];
		if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
	}

	function setDateFrom(value: string) {
		dateFrom = value;
		selected = [];
		page = 1;
	}

	function setDateTo(value: string) {
		dateTo = value;
		selected = [];
		page = 1;
	}

	function clearDates() {
		dateFrom = '';
		dateTo = '';
		selected = [];
		page = 1;
	}

	const allKeys = $derived([
		...data.folders.map((folder) => `folder:${folder.id}`),
		...pagedFiles.map((file) => `file:${file.id}`)
	]);

	function toggleAll(value: boolean) {
		selected = value ? [...allKeys] : [];
	}

	function selectedIds() {
		return {
			fileIds: selected.filter((key) => key.startsWith('file:')).map((key) => key.slice(5)),
			folderIds: selected.filter((key) => key.startsWith('folder:')).map((key) => key.slice(7))
		};
	}

	function openFolder(id: string) {
		goto(`/folder/${id}`);
	}

	function openFile(file: FileItem) {
		const url = `/api/files/${file.id}`;
		window.open(isPreviewable(file.mime_type, file.name) ? url : `${url}?download=1`, '_blank', 'noopener');
	}

	function downloadFile(file: FileItem) {
		location.href = `/api/files/${file.id}?download=1`;
	}

	async function renameItem(type: 'file' | 'folder', id: string, name: string): Promise<boolean> {
		if (renaming) return false;
		renaming = true;
		try {
			const res = await fetch(type === 'file' ? `/api/files/${id}` : `/api/folders/${id}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ name })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) {
				pushToast(body.message ?? 'Renommage impossible.', 'error');
				return false;
			}
			await invalidateAll();
			pushToast(type === 'file' ? 'Fichier renommé.' : 'Dossier renommé.', 'success');
			return true;
		} finally {
			renaming = false;
		}
	}

	function downloadFolder(folderId: string) {
		location.href = `/api/download?folder=${encodeURIComponent(folderId)}`;
	}

	function downloadSelection() {
		const { fileIds, folderIds } = selectedIds();
		const query = [
			...fileIds.map((id) => `file=${encodeURIComponent(id)}`),
			...folderIds.map((id) => `folder=${encodeURIComponent(id)}`)
		].join('&');
		if (query) location.href = `/api/download?${query}`;
	}

	async function upload(entries: { file: File; path: string }[]) {
		if (entries.length === 0) return;
		const items: UploadItem[] = entries.map((entry) => ({
			id: uuid(),
			label: entry.path || entry.file.name,
			status: 'pending'
		}));
		queue = [...queue, ...items];

		let imported = 0;
		let skipped = 0;
		let failed = 0;

		for (let index = 0; index < entries.length; index += 1) {
			const item = queue.find((candidate) => candidate.id === items[index].id);
			if (!item) continue;
			item.status = 'running';
			try {
				const form = new FormData();
				form.append('files', entries[index].file, entries[index].file.name);
				form.append('relativePaths', entries[index].path || entries[index].file.name);
				if (data.folderId) form.append('parentFolderId', data.folderId);

				const res = await fetch('/api/upload', { method: 'POST', body: form });
				const body = await res.json().catch(() => ({}));
				if (!res.ok) throw new Error(body.message ?? 'Échec du téléversement.');
				item.status = 'done';
				if (body.duplicates > 0) {
					item.message = 'Déjà présent';
					skipped += 1;
				} else {
					imported += 1;
				}
			} catch (error) {
				item.status = 'error';
				item.message = (error as Error).message;
				failed += 1;
			}
		}

		if (imported > 0 || skipped > 0) {
			await invalidateAll();
		}
		if (imported > 0) {
			pushToast(`${imported} fichier${imported > 1 ? 's' : ''} importé${imported > 1 ? 's' : ''}.`, 'success');
		}
		if (skipped > 0) {
			pushToast(`${skipped} doublon${skipped > 1 ? 's' : ''} ignoré${skipped > 1 ? 's' : ''} : déjà présent${skipped > 1 ? 's' : ''}.`, 'success');
		}
		if (failed > 0) {
			pushToast(`${failed} fichier${failed > 1 ? 's' : ''} en erreur.`, 'error');
		}

		setTimeout(() => {
			queue = queue.filter((item) => item.status !== 'done');
		}, 1800);
	}

	async function createFolder(name: string): Promise<boolean> {
		const res = await fetch('/api/folders', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name, parentId: data.folderId })
		});
		const body = await res.json().catch(() => ({}));
		if (!res.ok) {
			pushToast(body.message ?? 'Création impossible.', 'error');
			return false;
		}
		await invalidateAll();
		pushToast('Dossier créé.', 'success');
		return true;
	}

	async function patchCategory(payload: { fileIds: string[]; folderIds: string[]; categoryId: string | null }) {
		const res = await fetch('/api/bulk-category', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(payload)
		});
		const body = await res.json().catch(() => ({}));
		if (!res.ok) {
			pushToast(body.message ?? 'Changement impossible.', 'error');
			return;
		}
		await invalidateAll();
		pushToast(payload.categoryId ? 'Catégorie appliquée.' : 'Catégorie retirée.', 'success');
	}

	function setItemCategory(type: 'file' | 'folder', id: string, categoryId: string | null) {
		patchCategory({
			fileIds: type === 'file' ? [id] : [],
			folderIds: type === 'folder' ? [id] : [],
			categoryId
		});
	}

	function setSelectionCategory(categoryId: string | null) {
		patchCategory({ ...selectedIds(), categoryId });
	}

	async function askDelete() {
		const res = await fetch('/api/bulk-delete?dry=1', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(selectedIds())
		});
		const body = await res.json().catch(() => ({}));
		if (!res.ok) {
			pushToast(body.message ?? 'Suppression impossible.', 'error');
			return;
		}
		counts = { files: body.files ?? 0, folders: body.folders ?? 0 };
		confirming = true;
	}

	async function confirmDelete() {
		deleting = true;
		try {
			const res = await fetch('/api/bulk-delete', {
				method: 'DELETE',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(selectedIds())
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) {
				pushToast(body.message ?? 'Suppression impossible.', 'error');
				return;
			}
			confirming = false;
			selected = [];
			await invalidateAll();
			pushToast('Éléments supprimés.', 'success');
		} finally {
			deleting = false;
		}
	}
</script>

<div class="flex min-h-screen flex-col">
	<Header
		breadcrumb={data.breadcrumb}
		{categoryName}
		{view}
		onViewChange={setView}
		onNewFolder={createFolder}
		onUpload={upload}
		{dateFrom}
		{dateTo}
		onDateFromChange={setDateFrom}
		onDateToChange={setDateTo}
		onClearDates={clearDates}
	/>

	{#if dateFiltered}
		<div
			class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-blue-50/50 px-3 py-2 text-xs text-slate-600 dark:border-neutral-800 dark:bg-blue-500/10 dark:text-neutral-300 sm:px-6"
		>
			<span>
				Filtre de date actif : {visibleFiles.length} fichier{visibleFiles.length > 1 ? 's' : ''} affiché{visibleFiles.length > 1 ? 's' : ''} sur {data.files.length}.
			</span>
			<button
				type="button"
				onclick={clearDates}
				class="font-medium text-blue-600 hover:underline dark:text-blue-400"
			>
				Effacer le filtre
			</button>
		</div>
	{/if}

	<div class="flex-1 px-3 pb-36 pt-4 sm:px-6 sm:pb-28 sm:pt-5">
		<FileBrowser
			folders={data.folders}
			files={pagedFiles}
			emptyHint={dateFiltered && data.files.length > 0
				? 'Aucun fichier ne correspond à ces dates.'
				: undefined}
			categories={data.categories}
			{view}
			{selected}
			onToggle={toggle}
			onToggleAll={toggleAll}
			onOpenFolder={openFolder}
			onOpenFile={openFile}
			onDownload={(type, id) => {
				if (type === 'file') {
					const file = data.files.find((entry) => entry.id === id);
					if (file) downloadFile(file);
				} else {
					downloadFolder(id);
				}
			}}
			onSetCategory={setItemCategory}
			onRename={(type, id, name) => (renameTarget = { type, id, name })}
			onShare={(type, id) => {
				const name =
					type === 'file'
						? (data.files.find((file) => file.id === id)?.name ?? '')
						: (data.folders.find((folder) => folder.id === id)?.name ?? '');
				shareTarget = { type, id, name };
			}}
			onUpload={upload}
		/>

		{#if pageCount > 1}
			<Pagination
				page={currentPage}
				{pageCount}
				total={visibleFiles.length}
				perPage={PER_PAGE}
				onChange={goToPage}
			/>
		{/if}
	</div>

	{#if selected.length > 0}
		<SelectionBar
			count={selected.length}
			categories={data.categories}
			onCategory={setSelectionCategory}
			onDownload={downloadSelection}
			onDelete={askDelete}
			onClear={() => (selected = [])}
		/>
	{/if}
</div>

<UploadProgress items={queue} />

<ConfirmModal
	open={confirming}
	title="Supprimer la sélection"
	description="{counts.files} fichier(s) et {counts.folders} dossier(s), sous-dossiers inclus, seront définitivement supprimés."
	busy={deleting}
	onConfirm={confirmDelete}
	onCancel={() => (confirming = false)}
/>

<RenameModal
	target={renameTarget}
	busy={renaming}
			onSubmit={(name) =>
			renameTarget ? renameItem(renameTarget.type, renameTarget.id, name) : Promise.resolve(false)}
	onClose={() => (renameTarget = null)}
/>

<ShareModal target={shareTarget} onClose={() => (shareTarget = null)} />
