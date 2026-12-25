import { describe, expect, it } from 'vitest';
import { DEFAULT_IGNORED_PARAMS, fullUrl, isInSite, linkKey, paramMatcher, siteOf } from '../src/url';

const key = (url: string, extra: string[] = []) => linkKey(url, paramMatcher([...DEFAULT_IGNORED_PARAMS, ...extra]));

describe('linkKey', () => {
	it.each([
		['http://www.shop.com/a', 'https://shop.com/a'],
		['shop.com/a', 'https://shop.com/a'], // how version 0.1 stored them
		['localhost:3000/a', 'http://localhost:3000/a'],
		['https://shop.com', 'https://shop.com/'],
		['https://shop.com/a/', 'https://shop.com/a'],
		['https://shop.com/a#reviews', 'https://shop.com/a'],
		['https://shop.com/a?x=1&y=2', 'https://shop.com/a?y=2&x=1'],
		['https://shop.com/a?id=1&utm_source=x&UTM_Medium=y&gclid=z&srsltid=w', 'https://shop.com/a?id=1'],
		['https://www.amazon.com/Some-Title/dp/B0ABCDEF12/ref=sr_1_3?keywords=x&qid=1', 'https://www.amazon.com/dp/B0ABCDEF12'],
		['https://www.amazon.co.uk/gp/product/B0ABCDEF12?psc=1', 'https://amazon.co.uk/dp/B0ABCDEF12'],
		['https://www.ebay.com/itm/Some-Title/1234567890?hash=item1', 'https://www.ebay.com/itm/1234567890'],
		['https://es.aliexpress.com/item/100500.html?spm=a.b.c', 'https://es.aliexpress.com/item/100500.html'],
	])('%s is the same link as %s', (a, b) => {
		expect(key(a)).toBeDefined();
		expect(key(a)).toBe(key(b));
	});

	it.each([
		['https://shop.com/a?id=1', 'https://shop.com/a?id=2'],
		['https://shop.com/a', 'https://shop.com/A'],
		['https://app.com/#/one', 'https://app.com/#/two'],
		['https://www.amazon.com/dp/B0ABCDEF12', 'https://www.amazon.com/dp/B0ABCDEF13'],
		['https://www.amazon.com/s?k=mouse', 'https://www.amazon.com/s?k=keyboard'],
		['https://notamazon.com/dp/B0ABCDEF12?a=1', 'https://notamazon.com/dp/B0ABCDEF12?a=2'],
	])('%s is not the same link as %s', (a, b) => {
		expect(key(a)).not.toBe(key(b));
	});

	it('ignores the parameters the user adds', () => {
		expect(key('https://shop.com/a?pos=3&list_id=9', ['pos', 'list_*'])).toBe('shop.com/a');
	});

	it.each(['javascript:void(0)', 'mailto:a@b.com', 'tel:123', ''])('skips %s', (url) => {
		expect(key(url)).toBeUndefined();
	});
});

it.each([
	['slashes', `https://a.com/${'/'.repeat(100_000)}x`],
	['dots', `${'a.'.repeat(100_000)}a:x`],
])('is quick with addresses made to be slow (%s)', (_, url) => {
	const start = performance.now();
	key(url);
	expect(performance.now() - start).toBeLessThan(200);
});

it('never keeps user and password', () => {
	expect(fullUrl('https://me:secret@shop.com/a')).toBe('https://shop.com/a');
});

describe('sites', () => {
	it('reads the domain from addresses and bare domains', () => {
		expect(siteOf('https://www.shop.com/a')).toBe('shop.com');
		expect(siteOf('shop.com')).toBe('shop.com');
		expect(siteOf('about:addons')).toBeUndefined();
	});

	it('includes subdomains only', () => {
		expect(isInSite('m.shop.com', 'shop.com')).toBe(true);
		expect(isInSite('myshop.com', 'shop.com')).toBe(false);
	});
});
