<script lang="ts">
	import { Check, Copy, Link2, Trash2, X } from '@lucide/svelte';
	import { pushToast } from '#lib/toasts.svelte.ts';

	let {
		target,
		onClose
	}: {
		target: { type: 'file' | 'folder'; id: string; name: string } | null;
		onClose: () => void;
	} = $props();

	let loading = $state(false);
	let link = $state<string | null>(null);
	let shareId = $state<string | null>(null);
	let copied = $state(false);

	$effect(() => {
		const current = target;
		if (!current) return;
		load(current);
	});

	async function load(current: { type: 'file' | 'folder'; id: string }) {
		loading = true;
		link = null;
		shareId = null;
		copied = false;
		try {
			const res = await fetch('/api/shares', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(current.type === 'file' ? { fileId: current.id } : { folderId: current.id })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.message ?? 'Partage impossible.');
			shareId = body.share.id;
			link = `${location.origin}/s/${body.share.token}`;
		} catch (error) {
			pushToast((error as Error).message, 'error');
			onClose();
		} finally {
			loading = false;
		}
	}

	async function copy() {
		if (!link) return;
		try {
			await navigator.clipboard.writeText(link);
			copied = true;
			pushToast('Lien copié.', 'success');
			setTimeout(() => (copied = false), 2000);
		} catch {
			pushToast('Copie impossible. Sélectionnez le lien à la main.', 'error');
		}
	}

	async function revoke() {
		if (!shareId) return;
		const res = await fetch('/api/shares', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ id: shareId })
		});
		if (!res.ok) {
			pushToast('Révocation impossible.', 'error');
			return;
		}
		pushToast('Lien révoqué.', 'success');
		onClose();
	}
</script>

{#if target}
	<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4" role="presentation" onclick={onClose}>
		<div
			class="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white dark:bg-neutral-950 p-5 shadow-xl sm:p-6"
			role="dialog"
			aria-modal="true"
			aria-labelledby="share-title"
			tabindex="-1"
			onclick={(event) => event.stopPropagation()}
			onkeydown={() => {}}
		>
			<div class="mb-1 flex items-center justify-between">
				<h2 id="share-title" class="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-neutral-100">
					<Link2 class="h-4 w-4 text-blue-600 dark:text-blue-400" /> Partager
				</h2>
				<button onclick={onClose} class="rounded p-1 text-slate-400 dark:text-neutral-500 hover:bg-slate-100 dark:hover:bg-neutral-900" aria-label="Fermer">
					<X class="h-4 w-4" />
				</button>
			</div>
			<p class="mb-4 truncate text-sm text-slate-500 dark:text-neutral-400">{target.name}</p>

			{#if loading}
				<p class="py-6 text-center text-sm text-slate-500 dark:text-neutral-400">Création du lien…</p>
			{:else if link}
				<p class="mb-2 text-sm text-slate-600 dark:text-neutral-300">
					Toute personne avec ce lien peut consulter et télécharger, sans modifier.
				</p>
				<div class="mb-4 flex items-center gap-2">
					<input
						readonly
						value={link}
						class="flex-1 rounded-lg border border-slate-300 dark:border-neutral-700 bg-slate-50 dark:bg-black px-3 py-2 text-sm text-slate-700 dark:text-neutral-200"
					/>
					<button
						onclick={copy}
						class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
					>
						{#if copied}<Check class="h-4 w-4" />{:else}<Copy class="h-4 w-4" />{/if}
						{copied ? 'Copié' : 'Copier'}
					</button>
				</div>
				<div class="flex items-center justify-between">
					<a href={link} target="_blank" rel="noopener" class="text-sm text-blue-600 dark:text-blue-400 hover:underline">
						Ouvrir le lien
					</a>
					<button
						onclick={revoke}
						class="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900 px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/20"
					>
						<Trash2 class="h-4 w-4" /> Révoquer
					</button>
				</div>
			{/if}
		</div>
	</div>
{/if}
