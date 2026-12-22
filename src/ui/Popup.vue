<script setup lang="ts">
import { computed, ref } from 'vue';
import { addLink, addSite, disableOn, enableOn, removeLink, removeSite } from '../store';
import { siteOf } from '../url';
import { t, useRules } from './useRules';

const rules = useRules();
const url = ref<string>();

chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
	url.value = tab?.url ?? '';
});

const page = computed(() => {
	const site = url.value && siteOf(url.value);
	if (!rules.value || !url.value || !site) return undefined;
	return {
		url: url.value,
		site,
		link: rules.value.findLink(url.value),
		siteRule: rules.value.findSite(url.value),
		disabled: rules.value.isDisabledOn(url.value),
	};
});

const openOptions = () => chrome.runtime.openOptionsPage();
</script>

<template>
	<h1>UglyLinks</h1>
	<div v-if="page" class="actions">
		<button v-if="page.link" @click="removeLink(page.url)">{{ t('restorePage') }}</button>
		<button v-else @click="addLink(page.url)">{{ t('uglifyPage') }}</button>

		<button v-if="page.siteRule" @click="removeSite(page.siteRule.site)">
			{{ t('restoreSite', page.siteRule.site) }}
		</button>
		<button v-else @click="addSite(page.site)">{{ t('uglifySite', page.site) }}</button>

		<button v-if="page.disabled" @click="enableOn(page.url)">{{ t('enableHere') }}</button>
		<button v-else @click="disableOn(page.url)">{{ t('disableHere') }}</button>
	</div>
	<p v-else-if="rules && url !== undefined" class="muted">{{ t('notAWebPage') }}</p>

	<div class="footer">
		<span v-if="rules" class="muted">{{ t('linkCount', String(rules.links.length)) }}</span>
		<button @click="openOptions">{{ t('options') }}</button>
	</div>
</template>

<style scoped>
.actions { display: grid; gap: 8px; }
.actions button { text-align: left; overflow-wrap: anywhere; }
.footer { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; }
</style>
