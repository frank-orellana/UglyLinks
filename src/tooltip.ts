// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

import { createOverlay } from './overlay';

const CSS = `
	div {
		position: fixed; box-sizing: border-box; max-width: min(320px, calc(100vw - 16px));
		padding: 6px 10px; border-radius: 4px; pointer-events: none; overflow-wrap: anywhere;
		font: 13px/1.4 system-ui, sans-serif; color: #fff; background: #222; box-shadow: 0 2px 8px #0006;
	}
`;

let host: HTMLElement | undefined;

/** Shows a note next to a link. Not a `title`, because the page could read it. */
export function showTooltip(link: Element, note: string): void {
	hideTooltip();
	const overlay = createOverlay(CSS, hideTooltip);
	host = overlay.host;
	const box = document.createElement('div');
	box.textContent = note;
	overlay.root.append(box);
	document.documentElement.append(host);

	const at = link.getBoundingClientRect();
	const { width, height } = box.getBoundingClientRect();
	const below = at.bottom + 4;
	const top = below + height <= innerHeight ? below : at.top - height - 4;
	box.style.top = `${Math.max(8, top)}px`;
	box.style.left = `${Math.max(8, Math.min(at.left, innerWidth - width - 8))}px`;
}

export function hideTooltip(): void {
	host?.remove();
	host = undefined;
}
