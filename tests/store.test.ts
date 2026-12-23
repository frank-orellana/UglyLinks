import { beforeEach, expect, it, vi } from 'vitest';
import {
	addLink, addSite, exportBackup, importBackup, loadRules, removeLink, setIgnoredParams, setNote,
} from '../src/store';

beforeEach(() => {
	const items = new Map<string, unknown>();
	vi.stubGlobal('chrome', {
		storage: {
			local: {
				get: async () => Object.fromEntries(items),
				set: async (values: object) => Object.entries(values).forEach(([k, v]) => items.set(k, v)),
				remove: async (keys: string | string[]) => [keys].flat().forEach((k) => items.delete(k)),
			},
		},
	});
});

const PAGE = 'https://search.com/';

it('adds, annotates and removes a link through different versions of its address', async () => {
	await addLink('https://shop.com/a?utm_source=x');
	await addLink('https://www.shop.com/a');
	await setNote('http://shop.com/a/', ' bad reviews ');
	expect((await loadRules()).links).toHaveLength(1);
	expect((await loadRules()).judge('https://shop.com/a', PAGE)).toEqual({ by: 'link', note: 'bad reviews' });

	await removeLink('https://shop.com/a?gclid=1');
	expect((await loadRules()).links).toHaveLength(0);
});

it('applies new ignored parameters to links already saved', async () => {
	await addLink('https://shop.com/a?pos=1');
	expect((await loadRules()).findLink('https://shop.com/a?pos=2')).toBeUndefined();
	await setIgnoredParams(['pos', '*', '']);
	expect((await loadRules()).ignoredParams).toEqual(['pos']);
	expect((await loadRules()).findLink('https://shop.com/a?pos=2')).toBeDefined();
});

it('uglifies a whole site, except while visiting it', async () => {
	expect(await addSite('https://www.shop.com/a')).toBe(true);
	const rules = await loadRules();
	expect(rules.judge('https://m.shop.com/b', PAGE)).toEqual({ by: 'site', site: 'shop.com' });
	expect(rules.judge('https://shop.com/b', 'https://www.shop.com/')).toBeUndefined();
});

it('imports files from version 0.1 keeping the dates', async () => {
	const added = '2018-10-28T12:00:00.000Z';
	const file = {
		uglyLinks: [
			{ url: 'shop.com/a', added, last_seen: added, uglified_count: 1 },
			{ url: 'shop.com/a/', added },
			{ url: 'javascript:alert(1)', added },
			{ added },
		],
	};
	expect(await importBackup(file)).toBe(1);
	expect((await loadRules()).links).toEqual([{ url: 'https://shop.com/a', added, note: '' }]);
	expect(await importBackup(file)).toBe(0);
});

it('restores its own backups', async () => {
	await addLink('https://shop.com/a', 'paywall');
	await addSite('bad.com');
	await setIgnoredParams(['pos']);
	const backup = JSON.parse(JSON.stringify(await exportBackup()));

	await removeLink('https://shop.com/a');
	await importBackup(backup);
	expect(await exportBackup()).toEqual(backup);
	await expect(importBackup({ other: 1 })).rejects.toThrow();
});
