// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

import { loadRules, onRulesChanged, type Rules } from './store';
import { showToast } from './toast';

export type ToastMessage =
	| { type: 'toast'; kind: 'uglified'; url: string }
	| { type: 'toast'; kind: 'restored'; url: string; note: string }
	| { type: 'toast'; kind: 'site'; url: string; site: string };

type Link = HTMLAnchorElement | HTMLAreaElement;

const UGLY = 'data-uglylinks';
const LINKS = 'a[href], area[href]';

let rules: Rules;
let enabled = false;
/** Titles replaced by a note, to put back later. */
const originalTitles = new WeakMap<Link, string | null>();

function update(link: Link) {
	const verdict = enabled ? rules.judge(link.href, location.href) : undefined;
	link.toggleAttribute(UGLY, !!verdict);

	const note = verdict?.by === 'link' ? verdict.note : '';
	if (note) {
		if (!originalTitles.has(link)) originalTitles.set(link, link.getAttribute('title'));
		link.title = note;
	} else if (originalTitles.has(link)) {
		const title = originalTitles.get(link);
		if (title == null) link.removeAttribute('title');
		else link.title = title;
		originalTitles.delete(link);
	}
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
			node.querySelectorAll<Link>(LINKS).forEach((link) => links.add(link));
		}
	}
	links.forEach(update);
});

async function refresh() {
	rules = await loadRules();
	enabled = !rules.isDisabledOn(location.href);

	document.querySelectorAll<Link>(LINKS).forEach(update);
	observer.disconnect();
	if (enabled && (rules.links.length || rules.sites.length))
		observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
}

const safeRefresh = () => refresh().catch((e) => console.error('UglyLinks:', e));

onRulesChanged(safeRefresh);
// Pages restored with the back button may have missed changes
addEventListener('pageshow', (e) => e.persisted && safeRefresh());
chrome.runtime.onMessage.addListener((message: ToastMessage) => {
	if (message.type === 'toast') showToast(message);
});
safeRefresh();
