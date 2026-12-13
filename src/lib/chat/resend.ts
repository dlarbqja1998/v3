import { accountPending, roomComposer, type LocalMessage } from './composer-store';

export async function deliverMessage(user: number, room: string, demo: boolean, item: LocalMessage) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 15000);
	try {
		const response = await fetch('/chat/' + room + '/messages', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			cache: 'no-store',
			body: JSON.stringify({ action: 'send', expectedUser: user, clientId: item.id, body: item.body }),
			signal: controller.signal
		});
		const result = await response.json().catch(() => null);
		if (!response.ok || !Number.isSafeInteger(result?.sequence))
			throw new Error(result?.message ?? '전송 결과를 확인하지 못했어요.');
		await roomComposer(user, room, demo).remove(item.id);
		return result.notified === true;
	} finally {
		clearTimeout(timer);
	}
}

// 홈이나 목록으로 앱이 다시 열린 경우에도 사용자가 전송을 누른 항목만 복구한다.
export function resumeAccountOutbox(user: number, demo: boolean, onDelivered: () => void) {
	let stopped = false;
	let running = false;
	async function resume() {
		if (stopped || running || document.hidden || !navigator.onLine) return;
		running = true;
		let changed = false;
		try {
			const queued = await accountPending(user, demo);
			const failedRooms = new Set<string>();
			for (const { room, item } of queued) {
				if (stopped || document.hidden || !navigator.onLine) break;
				if (location.pathname === '/chat/' + room || failedRooms.has(room)) continue;
				try {
					await deliverMessage(user, room, demo, item);
					changed = true;
				} catch {
					failedRooms.add(room);
				}
			}
		} catch {
			/* 저장소가 차단되면 대화방 입력창에서 안내한다. */
		} finally {
			running = false;
		}
		if (changed && !stopped) onDelivered();
	}
	void resume();
	window.addEventListener('online', resume);
	document.addEventListener('visibilitychange', resume);
	return () => {
		stopped = true;
		window.removeEventListener('online', resume);
		document.removeEventListener('visibilitychange', resume);
	};
}
