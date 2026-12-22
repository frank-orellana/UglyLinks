// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ToastMessage } from './content';
import { migrateFrom01 } from './migrate';
import { addLink, loadRules, removeLink } from './store';

chrome.runtime.onInstalled.addListener(() => {
	chrome.contextMenus.removeAll(() => {
		chrome.contextMenus.create({
			id: 'uglify',
			title: chrome.i18n.getMessage('menuUglify'),
			contexts: ['link'],
			targetUrlPatterns: ['http://*/*', 'https://*/*'],
		});
	});
	migrateFrom01().catch((e) => console.error('Could not migrate the old links', e));
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
	const url = info.linkUrl;
	if (!url) return;

	const verdict = (await loadRules()).judge(url, tab?.url ?? info.pageUrl ?? '');
	let message: ToastMessage;
	if (verdict?.by === 'link') {
		await removeLink(url);
		message = { type: 'toast', kind: 'restored', url, note: verdict.note };
	} else if (verdict?.by === 'site') {
		message = { type: 'toast', kind: 'site', url, site: verdict.site };
	} else {
		await addLink(url);
		message = { type: 'toast', kind: 'uglified', url };
	}

	// Pages opened before the extension was installed have no content script
	if (tab?.id !== undefined) await chrome.tabs.sendMessage(tab.id, message).catch(() => {});
});
