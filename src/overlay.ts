// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

/** Everything that would tell the page what is being typed. */
const TYPING_EVENTS = [
	'keydown', 'keypress', 'keyup', 'beforeinput', 'input',
	'compositionstart', 'compositionupdate', 'compositionend', 'paste', 'copy', 'cut', 'drop',
];

const onEscape = new WeakMap<EventTarget, () => void>();

/**
 * Must run before the page's own scripts: the first listener on window is the
 * only one that can hide an event from all the others.
 */
export function hideTypingFromPage(): void {
	for (const type of TYPING_EVENTS)
		window.addEventListener(type, (e) => {
			const close = e.target && onEscape.get(e.target);
			if (!close) return;
			e.stopImmediatePropagation();
			if (type === 'keydown' && (e as KeyboardEvent).key === 'Escape') close();
		}, true);
}

/** A layer above the page. Its closed shadow root keeps the page from reading or clicking it. */
export function createOverlay(css: string, close: () => void): { host: HTMLElement; root: ShadowRoot } {
	const host = document.createElement('div');
	const root = host.attachShadow({ mode: 'closed' });
	const style = document.createElement('style');
	style.textContent = `:host { all: initial; position: fixed; z-index: 2147483647; }${css}`;
	root.append(style);
	onEscape.set(host, close);
	return { host, root };
}
