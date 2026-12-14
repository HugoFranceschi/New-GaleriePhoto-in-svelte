<script lang="ts">
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import Header from './Header.svelte';
	import FileBrowser from './FileBrowser.svelte';
	import SelectionBar from './SelectionBar.svelte';
	import ConfirmModal from './ConfirmModal.svelte';
	import ShareModal from './ShareModal.svelte';
	import UploadProgress from './UploadProgress.svelte';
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
	});

	function setView(next: 'list' | 'grid') {
		view = next;
		localStorage.setItem('drive-view', next);
	}

	function toggle(key: string) {
		selected = selected.includes(key) ? selected.filter((entry) => entry !== key) : [...selected, key];
	}

	const allKeys = $derived([
		...data.folders.map((folder) => `folder:${folder.id}`),
		...data.files.map((file) => `file:${file.id}`)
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
		window.open(isPreviewable(file.mime_type) ? url : `${url}?download=1`, '_blank', 'noopener');
	}

	function downloadFile(file: FileItem) {
		location.href = `/api/files/${file.id}?download=1`;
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
			id: crypto.randomUUID(),
			label: entry.path || entry.file.name,
			status: 'pending'
		}));
		queue = [...queue, ...items];

		let imported = 0;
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
				imported += 1;
			} catch (error) {
				item.status = 'error';
				item.message = (error as Error).message;
				failed += 1;
			}
		}

		if (imported > 0) {
			await invalidateAll();
			pushToast(`${imported} fichier${imported > 1 ? 's' : ''} importé${imported > 1 ? 's' : ''}.`, 'success');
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
	/>

	<div class="flex-1 px-3 pb-36 pt-4 sm:px-6 sm:pb-28 sm:pt-5">
		<FileBrowser
			folders={data.folders}
			files={data.files}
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
			onShare={(type, id) => {
				const name =
					type === 'file'
						? (data.files.find((file) => file.id === id)?.name ?? '')
						: (data.folders.find((folder) => folder.id === id)?.name ?? '');
				shareTarget = { type, id, name };
			}}
			onUpload={upload}
		/>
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

<ShareModal target={shareTarget} onClose={() => (shareTarget = null)} />
