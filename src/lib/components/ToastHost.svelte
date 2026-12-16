<script lang="ts">
	import { AlertCircle, CheckCircle2, Info, X } from '@lucide/svelte';
	import { dismissToast, getToasts } from '#lib/toasts.svelte.ts';

	const toasts = $derived(getToasts());

	const styles = {
		success: 'border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
		error: 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-500/15 text-red-800 dark:text-red-300',
		info: 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-slate-800 dark:text-neutral-100'
	};
</script>

<div
	class="pointer-events-none fixed right-3 top-3 z-[60] flex w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-2 sm:right-4 sm:top-4"
>
	{#each toasts as toast (toast.id)}
		<div class="pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2 text-sm shadow-sm {styles[toast.type]}">
			{#if toast.type === 'success'}
				<CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0" />
			{:else if toast.type === 'error'}
				<AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
			{:else}
				<Info class="mt-0.5 h-4 w-4 shrink-0" />
			{/if}
			<p class="flex-1">{toast.message}</p>
			<button onclick={() => dismissToast(toast.id)} aria-label="Fermer">
				<X class="h-4 w-4" />
			</button>
		</div>
	{/each}
</div>
