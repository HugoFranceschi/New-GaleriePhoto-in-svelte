<script lang="ts">
	import { Pencil } from '@lucide/svelte';

	let {
		target,
		busy = false,
		onSubmit,
		onClose
	}: {
		target: { id: string; name: string } | null;
		busy?: boolean;
		onSubmit: (name: string) => Promise<boolean>;
		onClose: () => void;
	} = $props();

	let name = $state('');
	let error = $state<string | null>(null);
	let inputEl: HTMLInputElement | undefined = $state();

	$effect(() => {
		if (target) {
			name = target.name;
			error = null;
		}
	});

	$effect(() => {
		if (target && inputEl) {
			inputEl.focus();
			inputEl.select();
		}
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!target || busy) return;
		const clean = name.trim();
		if (!clean) {
			error = 'Le nom est obligatoire.';
			return;
		}
		if (/[\\/]/.test(clean)) {
			error = 'Le nom ne peut pas contenir de barre oblique.';
			return;
		}
		error = null;
		const ok = await onSubmit(clean);
		if (ok) onClose();
	}
</script>

{#if target}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
		role="presentation"
		onclick={onClose}
	>
		<div
			class="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-neutral-950 sm:p-6"
			role="dialog"
			aria-modal="true"
			aria-labelledby="rename-title"
			tabindex="-1"
			onclick={(event) => event.stopPropagation()}
			onkeydown={() => {}}
		>
			<div class="mb-3 flex items-center gap-2">
				<Pencil class="h-5 w-5 text-blue-600 dark:text-blue-400" />
				<h2 id="rename-title" class="text-base font-semibold text-slate-900 dark:text-neutral-100">
					Renommer
				</h2>
			</div>
			<form onsubmit={submit}>
				<label class="block text-sm font-medium text-slate-700 dark:text-neutral-200">
					Nouveau nom
					<input
						bind:value={name}
						bind:this={inputEl}
						maxlength="255"
						class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:ring-blue-900"
					/>
				</label>
				{#if error}
					<p class="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>
				{/if}
				<div class="mt-5 flex justify-end gap-2">
					<button
						type="button"
						onclick={onClose}
						class="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-900"
					>
						Annuler
					</button>
					<button
						type="submit"
						disabled={busy}
						class="rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
					>
						{busy ? 'Renommage…' : 'Renommer'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
