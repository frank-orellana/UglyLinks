<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
	addSite, enableOn, exportBackup, importBackup, removeAllLinks, removeLink, removeSite, setIgnoredParams, setNote,
} from '../store';
import { DEFAULT_IGNORED_PARAMS } from '../url';
import { t, useRules } from './useRules';

const rules = useRules();
const tabs = ['links', 'sites', 'settings'] as const;
const tab = ref<(typeof tabs)[number]>('links');

const search = ref('');
const found = computed(() => {
	const words = search.value.toLowerCase().split(/\s+/);
	return (rules.value?.links ?? []).filter((link) => {
		const text = `${link.url} ${link.note}`.toLowerCase();
		return words.every((word) => text.includes(word));
	});
});

const PAGE_SIZE = 200;
const limit = ref(PAGE_SIZE);
watch(search, () => (limit.value = PAGE_SIZE));

const newSite = ref('');
const siteError = ref('');
async function submitSite() {
	siteError.value = (await addSite(newSite.value)) ? '' : t('invalidSite');
	if (!siteError.value) newSite.value = '';
}

const fileInput = ref<HTMLInputElement>();
const importResult = ref('');
async function importFile() {
	const file = fileInput.value?.files?.[0];
	if (!file) return;
	try {
		importResult.value = t('imported', String(await importBackup(JSON.parse(await file.text()))));
	} catch (e) {
		console.error('Import failed', e);
		importResult.value = t('importFailed');
	}
	fileInput.value!.value = ''; // so the same file can be chosen again
}

async function exportFile() {
	const blob = new Blob([JSON.stringify(await exportBackup(), null, 2)], { type: 'application/json' });
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = 'uglylinks.json';
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function confirmRemoveAll() {
	if (confirm(t('confirmRemoveAll'))) removeAllLinks();
}

const value = (e: Event) => (e.target as HTMLInputElement | HTMLTextAreaElement).value;
const shortUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '');
const dateFormat = new Intl.DateTimeFormat();
const date = (iso: string) => dateFormat.format(new Date(iso));
</script>

<template>
	<h1>UglyLinks</h1>
	<nav class="row">
		<button v-for="name in tabs" :key="name" :aria-pressed="tab === name" @click="tab = name">{{ t(name) }}</button>
	</nav>

	<template v-if="rules">
		<section v-if="tab === 'links'">
			<div class="row">
				<input v-model="search" type="search" :placeholder="t('search')" :aria-label="t('search')">
				<span class="muted">{{ t('linkCount', String(rules.links.length)) }}</span>
			</div>
			<p v-if="!rules.links.length" class="muted">{{ t('noLinks') }}</p>
			<table v-else>
				<thead>
					<tr><th>{{ t('links') }}</th><th>{{ t('note') }}</th><th>{{ t('dateAdded') }}</th><th></th></tr>
				</thead>
				<tbody>
					<tr v-for="link in found.slice(0, limit)" :key="link.url">
						<td class="url"><a :href="link.url" target="_blank" rel="noreferrer">{{ shortUrl(link.url) }}</a></td>
						<td><input :value="link.note" :aria-label="t('note')" @change="setNote(link.url, value($event))"></td>
						<td class="fit">{{ date(link.added) }}</td>
						<td class="fit"><button @click="removeLink(link.url)">{{ t('remove') }}</button></td>
					</tr>
				</tbody>
			</table>
			<p v-if="found.length > limit" class="row more"><button @click="limit += PAGE_SIZE">{{ t('showMore') }}</button></p>
		</section>

		<section v-else-if="tab === 'sites'">
			<h2>{{ t('sitesTitle') }}</h2>
			<p class="muted">{{ t('sitesHelp') }}</p>
			<form class="row" @submit.prevent="submitSite">
				<input v-model="newSite" placeholder="example.com" :aria-label="t('sitesTitle')" required>
				<button>{{ t('add') }}</button>
				<span role="alert">{{ siteError }}</span>
			</form>
			<p v-if="!rules.sites.length" class="muted">{{ t('none') }}</p>
			<table v-else>
				<tr v-for="s in rules.sites" :key="s.site">
					<td class="url">{{ s.site }}</td>
					<td class="fit">{{ date(s.added) }}</td>
					<td class="fit"><button @click="removeSite(s.site)">{{ t('remove') }}</button></td>
				</tr>
			</table>

			<h2>{{ t('disabledTitle') }}</h2>
			<p class="muted">{{ t('disabledHelp') }}</p>
			<p v-if="!rules.disabled.length" class="muted">{{ t('none') }}</p>
			<table v-else>
				<tr v-for="s in rules.disabled" :key="s.site">
					<td class="url">{{ s.site }}</td>
					<td class="fit">{{ date(s.added) }}</td>
					<td class="fit"><button @click="enableOn(s.site)">{{ t('remove') }}</button></td>
				</tr>
			</table>
		</section>

		<section v-else>
			<h2>{{ t('paramsTitle') }}</h2>
			<p class="muted">{{ t('paramsHelp') }}</p>
			<textarea
				rows="5" spellcheck="false" :aria-label="t('paramsTitle')" :value="rules.ignoredParams.join('\n')"
				@change="setIgnoredParams(value($event).split(/\s+/))"
			></textarea>
			<p class="muted">{{ t('paramsDefaults', DEFAULT_IGNORED_PARAMS.join(', ')) }}</p>

			<h2>{{ t('backupTitle') }}</h2>
			<div class="row">
				<button @click="exportFile">{{ t('export') }}</button>
				<button @click="fileInput?.click()">{{ t('import') }}</button>
				<input ref="fileInput" type="file" accept=".json" hidden @change="importFile">
				<button class="danger" @click="confirmRemoveAll">{{ t('removeAll') }}</button>
				<span role="status">{{ importResult }}</span>
			</div>
		</section>
	</template>
</template>

<style scoped>
nav button[aria-pressed='true'] { font-weight: 600; border-color: currentColor; }
.more { margin-top: 12px; }
input[type='search'] { flex: 1 1 240px; }
</style>
