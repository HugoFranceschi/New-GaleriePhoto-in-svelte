<script lang="ts">
	import { HardDrive } from '@lucide/svelte';

	let { form } = $props();
</script>

<div class="flex min-h-screen items-center justify-center px-4">
	<div class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
		<div class="mb-6 flex items-center gap-2 text-slate-900">
			<HardDrive class="h-6 w-6 text-blue-600" />
			<span class="text-lg font-semibold">Mon Drive</span>
		</div>
		<h1 class="mb-1 text-xl font-semibold text-slate-900">Connexion</h1>
		<p class="mb-6 text-sm text-slate-500">Accédez à vos fichiers et dossiers.</p>

		{#if form?.message}
			<p class="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{form.message}</p>
		{/if}

		<form method="POST" class="space-y-4">
			<label class="block text-sm font-medium text-slate-700">
				Email
				<input
					name="email"
					type="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
					class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
				/>
			</label>
			<label class="block text-sm font-medium text-slate-700">
				Mot de passe
				<input
					name="password"
					type="password"
					required
					autocomplete="current-password"
					class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
				/>
			</label>
			<button
				type="submit"
				class="w-full rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition hover:bg-blue-700"
			>
				Se connecter
			</button>
		</form>

		<p class="mt-6 text-center text-sm text-slate-500">
			Pas de compte ?
			<a href="/register" class="font-medium text-blue-600 hover:underline">Créer un compte</a>
		</p>
	</div>
</div>
