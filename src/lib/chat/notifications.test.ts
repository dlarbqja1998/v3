import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const script = readFileSync('static/chat-notifications-sw.js', 'utf8');
const roomId = 'a47dd3a0-e57a-43e0-99f8-dcb2cc106dd1';
const origin = 'https://golabau.test';
const url = origin + '/chat/' + roomId;

function worker(windows: object[] = []) {
	const handlers = new Map<string, (event: object) => void>();
	const clients = { matchAll: vi.fn(async () => windows), openWindow: vi.fn() };
	const registration = { showNotification: vi.fn() };
	runInNewContext(script, {
		URL,
		self: {
			location: { origin },
			clients,
			registration,
			addEventListener: (type: string, handler: (event: object) => void) => handlers.set(type, handler)
		}
	});
	const fire = async (type: string, event: object) => {
		let task: Promise<unknown> | undefined;
		handlers.get(type)!({
			...event,
			waitUntil: (promise: Promise<unknown>) => {
				task = promise;
			}
		});
		await task;
	};
	const click = (id: string) =>
		fire('notificationclick', { notification: { data: { roomId: id }, close: vi.fn() } });
	return { clients, registration, click, fire };
}

it('채팅 푸시에서 대화방 식별자만 가져와 알림을 표시한다', async () => {
	const w = worker();
	await w.fire('push', {
		data: { json: () => ({ type: 'chat-message', roomId, body: '비공개 본문' }) }
	});
	expect(w.registration.showNotification).toHaveBeenCalledWith(
		'골라바유 채팅',
		expect.objectContaining({
			body: '새 메시지가 도착했어요.',
			data: { roomId }
		})
	);
	await w.fire('push', {
		data: { json: () => ({ type: 'chat-message', roomId: 'https://other.test' }) }
	});
	expect(w.registration.showNotification).toHaveBeenCalledTimes(1);
});
it('같은 방이 열려 있으면 권한을 다시 확인하고 해당 창을 선택한다', async () => {
	const current = { focus: vi.fn() };
	const tab = { url, navigate: vi.fn(async () => current) };
	const w = worker([tab]);
	await w.click(roomId);
	expect(tab.navigate).toHaveBeenCalledWith(url);
	expect(current.focus).toHaveBeenCalledOnce();
	expect(w.clients.openWindow).not.toHaveBeenCalled();
});
it('열린 방이 없거나 기존 창이 닫히면 대상 방을 새 창으로 연다', async () => {
	for (const windows of [[], [{ url: origin + '/chat' }], [{ url, navigate: async () => null }]]) {
		const w = worker(windows);
		await w.click(roomId);
		expect(w.clients.openWindow).toHaveBeenCalledWith(url);
	}
});
it('방 식별자가 잘못된 알림을 누르면 창을 열지 않는다', async () => {
	const w = worker();
	await w.click('//other.test');
	expect(w.clients.matchAll).not.toHaveBeenCalled();
	expect(w.clients.openWindow).not.toHaveBeenCalled();
});
