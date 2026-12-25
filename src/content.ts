// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

import { hideTypingFromPage } from './overlay';
import { loadRules, onRulesChanged, type Rules } from './store';
import { showToast } from './toast';
import { hideTooltip, showTooltip } from './tooltip';

export type ToastMessage =
	| { type: 'toast'; kind: 'uglified'; url: string }
	| { type: 'toast'; kind: 'restored'; url: string; note: string }
	| { type: 'toast'; kind: 'site'; url: string; site: string };

type Link = HTMLAnchorElement | HTMLAreaElement;

const UGLY = 'data-uglylinks';
const LINKS = 'a[href], area[href]';

let rules: Rules | undefined;
let enabled = false;
let stale = false;

function update(link: Link) {
	link.toggleAttribute(UGLY, enabled && !!rules?.judge(link.href, location.href));
}

/** Catches links added later (infinite scroll) and links whose address changes. */
const observer = new MutationObserver((mutations) => {
	const links = new Set<Link>();
	for (const mutation of mutations) {
		if (mutation.type === 'attributes') {
			if ((mutation.target as Element).matches('a, area')) links.add(mutation.target as Link);
			continue;
		}
		for (const node of mutation.addedNodes) {
			if (!(node instanceof Element)) continue;
			if (node.matches(LINKS)) links.add(node as Link);
			if (node.firstElementChild) node.querySelectorAll<Link>(LINKS).forEach((link) => links.add(link));
		}
	}
	links.forEach(update);
});

function onHover(e: Event) {
	const link = e.target instanceof Element && e.target.closest<Link>(`[${UGLY}]`);
	const note = link && rules?.findLink(link.href)?.note;
	if (note) showTooltip(link, note);
	else hideTooltip();
}

async function refresh() {
	stale = false;
	const loaded = await loadRules();
	const wasActive = enabled;
	rules = loaded;
	enabled = !rules.isDisabledOn(location.href) && rules.links.length + rules.sites.length > 0;

	observer.disconnect();
	document.removeEventListener('mouseover', onHover, true);
	hideTooltip();
	if (enabled || wasActive) document.querySelectorAll<Link>(LINKS).forEach(update);
	if (enabled) {
		observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
		document.addEventListener('mouseover', onHover, { capture: true, passive: true });
	}
}

const safeRefresh = () => refresh().catch((e) => console.error('UglyLinks:', e));

hideTypingFromPage();
onRulesChanged(() => {
	// Tabs in the background wait until they are seen
	if (document.hidden) stale = true;
	else safeRefresh();
});
document.addEventListener('visibilitychange', () => {
	if (stale && !document.hidden) safeRefresh();
});
// Pages restored with the back button may have missed changes
addEventListener('pageshow', (e) => e.persisted && safeRefresh());
chrome.runtime.onMessage.addListener((message: ToastMessage) => {
	if (message.type === 'toast') showToast(message);
});
safeRefresh();
