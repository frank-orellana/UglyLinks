// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

/** Parameters that only track where a click came from. A trailing * is a wildcard. */
export const DEFAULT_IGNORED_PARAMS: readonly string[] = [
	'utm_*',
	'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid',
	'srsltid', // added by Google Shopping
	'_ga', '_gl',
	'fbclid', 'igshid', 'msclkid', 'yclid', 'ttclid', 'twclid', 'epik',
	'mc_cid', 'mc_eid', 'mkt_tok',
	'irclickid', 'irgwc', 'cjevent', 'awc',
];

/**
 * Shops that put the product id in the path. The rest of the address (title,
 * search terms, position in the results...) changes for the same product.
 */
const SHOPS: { host: RegExp; path: RegExp; product: string }[] = [
	{
		host: /(^|\.)amazon\.(com?\.)?[a-z]{2,3}$/,
		path: /\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?=\/|$)/i,
		product: '/dp/',
	},
	{ host: /(^|\.)ebay\.(com?\.)?[a-z]{2,3}$/, path: /^\/itm\/(?:[^/]+\/)?(\d+)\/?$/, product: '/itm/' },
	{ host: /(^|\.)aliexpress\.(com|us)$/, path: /^\/item\/(?:[^/]+\/)?(\d+)\.html$/, product: '/item/' },
];

// Runs for every link of every page, so nothing here may take more than linear
// time, not even with addresses made to be slow.
function parse(url: string): URL | undefined {
	let full = url;
	if (!/^https?:/i.test(url)) {
		// Version 0.1 stored addresses without the protocol
		const name = url.slice(0, Math.max(url.indexOf(':'), 0));
		const isHostAndPort = (name === 'localhost' || name.includes('.')) && /\d/.test(url.charAt(name.length + 1));
		if (/^[a-z][a-z0-9+.-]*:/i.test(url) && !isHostAndPort) return undefined;
		full = `https://${url}`;
	}
	try {
		const parsed = new URL(full);
		return parsed.hostname ? parsed : undefined;
	} catch {
		return undefined;
	}
}

/** The complete address without user or password. Undefined if it isn't a web address. */
export function fullUrl(url: string): string | undefined {
	const parsed = parse(url);
	if (!parsed) return undefined;
	parsed.username = parsed.password = '';
	return parsed.href;
}

/** The domain of an address, without "www.". Undefined if it isn't a web address. */
export function siteOf(url: string): string | undefined {
	return parse(url)?.hostname.replace(/^www\./, '');
}

export function isInSite(host: string, site: string): boolean {
	return host === site || host.endsWith(`.${site}`);
}

export function paramMatcher(patterns: readonly string[]): (name: string) => boolean {
	const exact = new Set<string>();
	const prefixes: string[] = [];
	for (const pattern of patterns) {
		const p = pattern.toLowerCase();
		if (p.endsWith('*')) prefixes.push(p.slice(0, -1));
		else exact.add(p);
	}
	return (name) => {
		const n = name.toLowerCase();
		return exact.has(n) || prefixes.some((prefix) => n.startsWith(prefix));
	};
}

/**
 * Two addresses with the same key are the same link: protocol, "www.", trailing
 * slash, parameter order, ignored parameters and in-page anchors don't count.
 */
export function linkKey(url: string, isIgnored: (param: string) => boolean): string | undefined {
	const parsed = parse(url);
	if (!parsed) return undefined;

	const host = parsed.host.replace(/^www\./, '');
	for (const shop of SHOPS) {
		const id = shop.host.test(host) && shop.path.exec(parsed.pathname)?.[1];
		if (id) return host + shop.product + id.toUpperCase();
	}

	let query = '';
	if (parsed.search) {
		const params = new URLSearchParams([...parsed.searchParams].filter(([name]) => !isIgnored(name)));
		params.sort();
		if (params.size) query = `?${params}`;
	}
	let end = parsed.pathname.length;
	while (parsed.pathname[end - 1] === '/') end--;
	// "#/route" and "#!route" are pages in some web apps; other hashes are anchors
	const hash = /^#[/!]/.test(parsed.hash) ? parsed.hash : '';
	return host + parsed.pathname.slice(0, end) + query + hash;
}
