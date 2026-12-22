// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

import type { ToastMessage } from './content';
import { addLink, addSite, removeLink, removeSite, setNote } from './store';
import { siteOf } from './url';

const VISIBLE_MS = 6000;

const CSS = `
	:host { all: initial; position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; }
	form {
		display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
		max-width: min(420px, calc(100vw - 56px)); padding: 12px; border-radius: 8px;
		font: 14px/1.4 system-ui, sans-serif; color: #fff; background: #222;
		box-shadow: 0 4px 16px #0006;
	}
	p { flex: 1 1 100%; margin: 0; }
	input, button { font: inherit; color: inherit; border-radius: 4px; border: 1px solid #888; padding: 4px 8px; }
	input { flex: 1 1 160px; background: #111; }
	input::placeholder { color: #aaa; }
	button { background: #444; cursor: pointer; }
	button:hover { background: #555; }
	:focus-visible { outline: 2px solid yellow; }
`;

const t = chrome.i18n.getMessage;
let close: (() => void) | undefined;

/** Confirms what the context menu did and offers the follow-ups that make sense. */
export function showToast(message: ToastMessage) {
	close?.();

	const host = document.createElement('div');
	const root = host.attachShadow({ mode: 'open' });
	const style = document.createElement('style');
	style.textContent = CSS;
	const form = document.createElement('form');
	const text = document.createElement('p');
	text.setAttribute('role', 'status');
	form.append(text);
	root.append(style, form);

	let timer = 0;
	const thisClose = () => {
		clearTimeout(timer);
		host.remove();
	};
	close = thisClose;
	const startTimer = () => {
		clearTimeout(timer);
		timer = window.setTimeout(() => {
			if (form.matches(':hover') || root.activeElement) startTimer();
			else thisClose();
		}, VISIBLE_MS);
	};

	const run = (action: () => Promise<unknown>) => {
		thisClose();
		action().catch((e) => console.error('UglyLinks:', e));
	};
	const button = (label: string, action: () => Promise<unknown>) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.textContent = label;
		b.addEventListener('click', () => run(action));
		form.append(b);
	};

	const { url } = message;
	if (message.kind === 'uglified') {
		const site = siteOf(url);
		text.textContent = t('toastUglified');
		const input = document.createElement('input');
		input.placeholder = t('notePlaceholder');
		input.setAttribute('aria-label', t('notePlaceholder'));
		form.append(input);
		form.addEventListener('submit', (e) => {
			e.preventDefault();
			run(() => setNote(url, input.value));
		});
		const save = document.createElement('button');
		save.textContent = t('save');
		form.append(save);
		if (site && site !== siteOf(location.href)) button(t('uglifySite', site), () => addSite(site));
		button(t('undo'), () => removeLink(url));
	} else if (message.kind === 'restored') {
		const { note } = message;
		text.textContent = t('toastRestored');
		button(t('undo'), () => addLink(url, note));
	} else {
		const { site } = message;
		text.textContent = t('toastSite', site);
		button(t('restoreSite', site), () => removeSite(site));
	}

	// Keep typing here from triggering the page's keyboard shortcuts
	for (const type of ['keydown', 'keypress', 'keyup'])
		host.addEventListener(type, (e) => {
			if (type === 'keydown' && (e as KeyboardEvent).key === 'Escape') thisClose();
			e.stopPropagation();
		});

	document.documentElement.append(host);
	startTimer();
}
