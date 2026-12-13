export type LocalMessage = { id: string; body: string; createdAt: number };
type Entry = LocalMessage & { kind: 'draft' | 'pending' };

let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
	if (!database) {
		database = new Promise<IDBDatabase>((resolve, reject) => {
			const request = indexedDB.open('golabau-chat-composer', 1);
			request.onupgradeneeded = () => request.result.createObjectStore('messages');
			request.onerror = () => reject(request.error);
			request.onsuccess = () => {
				const db = request.result;
				db.onversionchange = () => {
					db.close();
					database = undefined;
				};
				resolve(db);
			};
		}).catch((reason) => {
			database = undefined;
			throw reason;
		});
	}
	return database;
}

async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => () => T) {
	const db = await openDatabase();
	return new Promise<T>((resolve, reject) => {
		const tx = db.transaction('messages', mode, { durability: 'strict' });
		tx.onabort = () => reject(tx.error ?? new Error('기기 저장소를 사용할 수 없습니다.'));
		const result = run(tx.objectStore('messages'));
		tx.oncomplete = () => resolve(result());
	});
}

export function accountPending(user: number, demo: boolean) {
	const scope = [demo ? 'demo' : 'member', user];
	return transaction('readonly', (store) => {
		const pending: { room: string; item: LocalMessage }[] = [];
		const cursor = store.openCursor(IDBKeyRange.bound(scope, [...scope, []]));
		cursor.onsuccess = () => {
			const row = cursor.result;
			if (!row) return;
			const entry = row.value as Entry;
			if (entry.kind === 'pending')
				pending.push({ room: String((row.key as IDBValidKey[])[2]), item: entry });
			row.continue();
		};
		return () => pending.sort((a, b) => a.item.createdAt - b.item.createdAt);
	});
}

// 계정과 방이 같아도 예전 전송의 완료 처리가 새 초안을 지우지 않도록 키를 나눈다.
export function roomComposer(user: number, room: string, demo: boolean) {
	const scope = [demo ? 'demo' : 'member', user, room];
	const draftKey = [...scope, 'draft'];
	const pendingKey = (id: string) => [...scope, 'pending', id];
	return {
		restore: () =>
			transaction('readonly', (store) => {
				const request = store.getAll(IDBKeyRange.bound(scope, [...scope, []]));
				return () => {
					const entries = request.result as Entry[];
					return {
						draft: entries.find((entry) => entry.kind === 'draft'),
						pending: entries
							.filter((entry) => entry.kind === 'pending')
							.sort((a, b) => a.createdAt - b.createdAt)
					};
				};
			}),
		edit: (item: LocalMessage) =>
			transaction('readwrite', (store) => {
				if (item.body) store.put({ ...item, kind: 'draft' }, draftKey);
				else store.delete(draftKey);
				return () => undefined;
			}),
		queue: (item: LocalMessage) =>
			transaction('readwrite', (store) => {
				store.put({ ...item, kind: 'pending' }, pendingKey(item.id));
				const current = store.get(draftKey);
				current.onsuccess = () => {
					if (current.result?.id === item.id) store.delete(draftKey);
				};
				return () => undefined;
			}),
		remove: (id: string) =>
			transaction('readwrite', (store) => {
				store.delete(pendingKey(id));
				return () => undefined;
			})
	};
}
