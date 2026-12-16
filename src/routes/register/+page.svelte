<script lang="ts">
	import { Eye, EyeOff, HardDrive } from '@lucide/svelte';

	let { form } = $props();

	let showPassword = $state(false);
</script>

<div class="flex min-h-screen items-center justify-center px-4">
	<div class="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-8 shadow-sm">
		<div class="mb-6 flex items-center gap-2 text-slate-900 dark:text-neutral-100">
			<HardDrive class="h-6 w-6 text-blue-600 dark:text-blue-400" />
			<span class="text-lg font-semibold">Mon Drive</span>
		</div>
		<h1 class="mb-1 text-xl font-semibold text-slate-900 dark:text-neutral-100">Créer un compte</h1>
		<p class="mb-6 text-sm text-slate-500 dark:text-neutral-400">Vos fichiers restent sur votre machine.</p>

		{#if form?.message}
			<p class="mb-4 rounded-lg bg-red-50 dark:bg-red-500/15 px-3 py-2 text-sm text-red-700 dark:text-red-300">{form.message}</p>
		{/if}

		<form method="POST" class="space-y-4">
			<label class="block text-sm font-medium text-slate-700 dark:text-neutral-200">
				Nom
				<input
					name="name"
					required
					autocomplete="name"
					value={form?.name ?? ''}
					class="mt-1 w-full rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-2 text-slate-900 dark:text-neutral-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900"
				/>
			</label>
			<label class="block text-sm font-medium text-slate-700 dark:text-neutral-200">
				Email
				<input
					name="email"
					type="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
					class="mt-1 w-full rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-2 text-slate-900 dark:text-neutral-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900"
				/>
			</label>
			<div class="block text-sm font-medium text-slate-700 dark:text-neutral-200">
				<label for="password">Mot de passe</label>
				<div class="relative mt-1">
					<input
						id="password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						required
						minlength="8"
						autocomplete="new-password"
						class="w-full rounded-lg border border-slate-300 dark:border-neutral-700 px-3 py-2 pr-10 text-slate-900 dark:text-neutral-100 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900"
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						class="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:text-neutral-500 dark:hover:text-neutral-300"
						title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
						aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
						aria-pressed={showPassword}
					>
						{#if showPassword}
							<EyeOff class="h-4 w-4" />
						{:else}
							<Eye class="h-4 w-4" />
						{/if}
					</button>
				</div>
				<span class="mt-1 block text-xs font-normal text-slate-500 dark:text-neutral-400">8 caractères minimum.</span>
			</div>
			<button
				type="submit"
				class="w-full rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition hover:bg-blue-700"
			>
				Créer mon compte
			</button>
		</form>

		<p class="mt-6 text-center text-sm text-slate-500 dark:text-neutral-400">
			Déjà un compte ?
			<a href="/login" class="font-medium text-blue-600 dark:text-blue-400 hover:underline">Se connecter</a>
		</p>
	</div>
</div>
