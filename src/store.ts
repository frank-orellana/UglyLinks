// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

import { DEFAULT_IGNORED_PARAMS, fullUrl, isInSite, linkKey, paramMatcher, siteOf } from './url';

// Each record has its own storage key, so two tabs writing at once can't
// overwrite each other's changes.
const LINK = 'link:';
const SITE = 'site:';
const DISABLED = 'disabled:';
const IGNORED_PARAMS = 'ignoredParams';

export interface LinkRecord {
	url: string;
	added: string;
	note: string;
}

export interface SiteRecord {
	site: string;
	added: string;
}

export interface Backup {
	uglyLinks: LinkRecord[];
	sites: SiteRecord[];
	disabled: SiteRecord[];
	ignoredParams: string[];
}

export type Verdict = { by: 'link'; note: string } | { by: 'site'; site: string };

type Items = Record<string, unknown>;

/** A read-only snapshot of everything the user has saved. */
export class Rules {
	readonly links: LinkRecord[] = [];
	readonly sites: SiteRecord[] = [];
	readonly disabled: SiteRecord[] = [];
	readonly ignoredParams: string[];
	private readonly byKey = new Map<string, LinkRecord>();
	private readonly bySite = new Map<string, SiteRecord>();
	private readonly isIgnored: (param: string) => boolean;

	constructor(items: Items) {
		this.ignoredParams = (items[IGNORED_PARAMS] as string[] | undefined) ?? [];
		this.isIgnored = paramMatcher([...DEFAULT_IGNORED_PARAMS, ...this.ignoredParams]);

		for (const [key, value] of Object.entries(items)) {
			if (key.startsWith(LINK)) this.links.push(value as LinkRecord);
			else if (key.startsWith(SITE)) this.sites.push(value as SiteRecord);
			else if (key.startsWith(DISABLED)) this.disabled.push(value as SiteRecord);
		}
		for (const link of this.links) {
			const key = this.keyOf(link.url);
			if (key) this.byKey.set(key, link);
		}
		for (const site of this.sites) this.bySite.set(site.site, site);
		for (const list of [this.links, this.sites, this.disabled])
			list.sort((a, b) => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0));
	}

	keyOf(url: string): string | undefined {
		return linkKey(url, this.isIgnored);
	}

	findLink(url: string): LinkRecord | undefined {
		const key = this.keyOf(url);
		return key === undefined ? undefined : this.byKey.get(key);
	}

	findSite(url: string): SiteRecord | undefined {
		if (!this.bySite.size) return undefined;
		// m.shop.com, then shop.com, then com
		let host = siteOf(url) ?? '';
		while (host) {
			const site = this.bySite.get(host);
			if (site) return site;
			const dot = host.indexOf('.');
			host = dot < 0 ? '' : host.slice(dot + 1);
		}
		return undefined;
	}

	isDisabledOn(pageUrl: string): boolean {
		const host = siteOf(pageUrl);
		return this.disabled.some((d) => d.site === host);
	}

	/** Why a link on a page should be ugly, or undefined if it shouldn't. */
	judge(url: string, pageUrl: string): Verdict | undefined {
		const link = this.findLink(url);
		if (link) return { by: 'link', note: link.note };
		const site = this.findSite(url);
		// While visiting an uglified site its own menus should stay readable
		if (site && !isInSite(siteOf(pageUrl) ?? '', site.site)) return { by: 'site', site: site.site };
		return undefined;
	}
}

export async function loadRules(): Promise<Rules> {
	return new Rules(await chrome.storage.local.get(null));
}

export function onRulesChanged(callback: () => void): void {
	chrome.storage.onChanged.addListener((_changes, area) => {
		if (area === 'local') callback();
	});
}

const now = () => new Date().toISOString();

export async function addLink(address: string, note = ''): Promise<void> {
	const url = fullUrl(address);
	if (!url || (await loadRules()).findLink(url)) return;
	const record: LinkRecord = { url, added: now(), note };
	await chrome.storage.local.set({ [LINK + url]: record });
}

/** Removes every saved address that counts as this same link. */
export async function removeLink(url: string): Promise<void> {
	const rules = await loadRules();
	const key = rules.keyOf(url);
	const same = rules.links.filter((l) => l.url === url || (key !== undefined && rules.keyOf(l.url) === key));
	await chrome.storage.local.remove(same.map((l) => LINK + l.url));
}

export async function setNote(url: string, note: string): Promise<void> {
	const link = (await loadRules()).findLink(url);
	if (link) await chrome.storage.local.set({ [LINK + link.url]: { ...link, note: note.trim() } });
}

/** Accepts a domain or a full address. Returns false if it's neither. */
export async function addSite(address: string): Promise<boolean> {
	return addSiteRecord(SITE, address);
}

export async function removeSite(site: string): Promise<void> {
	await chrome.storage.local.remove(SITE + site);
}

export async function disableOn(pageUrl: string): Promise<boolean> {
	return addSiteRecord(DISABLED, pageUrl);
}

export async function enableOn(pageUrl: string): Promise<void> {
	await chrome.storage.local.remove(DISABLED + siteOf(pageUrl));
}

async function addSiteRecord(prefix: string, address: string): Promise<boolean> {
	const site = siteOf(address.trim());
	if (!site) return false;
	const record: SiteRecord = { site, added: now() };
	await chrome.storage.local.set({ [prefix + site]: record });
	return true;
}

export async function setIgnoredParams(params: string[]): Promise<void> {
	await chrome.storage.local.set({ [IGNORED_PARAMS]: cleanParams(params) });
}

function cleanParams(params: unknown[]): string[] {
	// A lone "*" would make every page of a site the same link
	const names = params.map((p) => String(p).trim()).filter((p) => p && p !== '*');
	return [...new Set(names)];
}

export async function removeAllLinks(): Promise<void> {
	const { links } = await loadRules();
	await chrome.storage.local.remove(links.map((l) => LINK + l.url));
}

export async function exportBackup(): Promise<Backup> {
	const { links, sites, disabled, ignoredParams } = await loadRules();
	return { uglyLinks: links, sites, disabled, ignoredParams };
}

/**
 * Merges a backup into what's already saved, which wins on conflict. Also reads
 * files exported by version 0.1. Returns how many links were new.
 */
export async function importBackup(data: unknown): Promise<number> {
	const backup = (data ?? {}) as Partial<Record<keyof Backup, unknown>>;
	if (!Array.isArray(backup.uglyLinks)) throw new Error('Not an UglyLinks file');

	const rules = await loadRules();
	const items: Items = {};
	const seen = new Set<string>();

	for (const entry of backup.uglyLinks) {
		const url = typeof entry?.url === 'string' ? fullUrl(entry.url) : undefined;
		const key = url && rules.keyOf(url);
		if (!url || !key || seen.has(key) || rules.findLink(url)) continue;
		seen.add(key);
		const record: LinkRecord = {
			url,
			added: validDate(entry.added),
			note: typeof entry.note === 'string' ? entry.note : '',
		};
		items[LINK + url] = record;
	}

	const addSites = (prefix: string, list: unknown, existing: SiteRecord[]) => {
		if (!Array.isArray(list)) return;
		for (const entry of list) {
			const site = typeof entry?.site === 'string' ? siteOf(entry.site) : undefined;
			if (!site || existing.some((s) => s.site === site)) continue;
			items[prefix + site] = { site, added: validDate(entry.added) } satisfies SiteRecord;
		}
	};
	addSites(SITE, backup.sites, rules.sites);
	addSites(DISABLED, backup.disabled, rules.disabled);

	if (Array.isArray(backup.ignoredParams))
		items[IGNORED_PARAMS] = cleanParams([...rules.ignoredParams, ...backup.ignoredParams]);

	await chrome.storage.local.set(items);
	return seen.size;
}

function validDate(value: unknown): string {
	const date = new Date(value as string);
	return value && !isNaN(date.getTime()) ? date.toISOString() : now();
}
