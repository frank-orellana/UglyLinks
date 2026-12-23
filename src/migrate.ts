// Copyright 2018-2026 Franklin Orellana
// SPDX-License-Identifier: GPL-3.0-or-later

import { importBackup } from './store';

const MIGRATED = 'migratedFrom01';

/** Copies the links saved by version 0.1 (IndexedDB) once. The old database is left alone. */
export async function migrateFrom01(): Promise<void> {
	if ((await chrome.storage.local.get(MIGRATED))[MIGRATED]) return;

	const db = await openExisting('uglylinks-db');
	if (db) {
		try {
			const uglyLinks = await readAll(db, 'uglyfied_links');
			const disabled = await readAll(db, 'disabled_webs');
			await importBackup({
				uglyLinks,
				disabled: disabled.map((d) => ({ site: d.url, added: d.added })),
			});
		} finally {
			db.close();
		}
	}
	await chrome.storage.local.set({ [MIGRATED]: true });
}

function openExisting(name: string): Promise<IDBDatabase | undefined> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(name);
		let isNew = false;
		request.onupgradeneeded = () => {
			// It didn't exist: cancel instead of creating an empty one
			isNew = true;
			request.transaction!.abort();
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => (isNew ? resolve(undefined) : reject(request.error));
	});
}

function readAll(db: IDBDatabase, store: string): Promise<{ url: string; added: unknown }[]> {
	if (!db.objectStoreNames.contains(store)) return Promise.resolve([]);
	return new Promise((resolve, reject) => {
		const request = db.transaction(store).objectStore(store).getAll();
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}
