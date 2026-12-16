<script lang="ts">
	import { AlertTriangle } from '@lucide/svelte';

	let {
		open,
		title,
		description,
		confirmLabel = 'Supprimer',
		busy = false,
		onConfirm,
		onCancel
	}: {
		open: boolean;
		title: string;
		description: string;
		confirmLabel?: string;
		busy?: boolean;
		onConfirm: () => void;
		onCancel: () => void;
	} = $props();
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
		role="presentation"
		onclick={onCancel}
	>
		<div
			class="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white dark:bg-neutral-950 p-5 shadow-xl sm:p-6"
			role="dialog"
			aria-modal="true"
			aria-labelledby="confirm-title"
			tabindex="-1"
			onclick={(event) => event.stopPropagation()}
			onkeydown={() => {}}
		>
			<div class="mb-3 flex items-center gap-2 text-red-600 dark:text-red-400">
				<AlertTriangle class="h-5 w-5" />
				<h2 id="confirm-title" class="text-base font-semibold text-slate-900 dark:text-neutral-100">{title}</h2>
			</div>
			<p class="mb-6 text-sm text-slate-600 dark:text-neutral-300">{description}</p>
			<div class="flex justify-end gap-2">
				<button
					onclick={onCancel}
					class="rounded-lg border border-slate-200 dark:border-neutral-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900"
				>
					Annuler
				</button>
				<button
					onclick={onConfirm}
					disabled={busy}
					class="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
				>
					{busy ? 'Suppression…' : confirmLabel}
				</button>
			</div>
		</div>
	</div>
{/if}
