function chatRoomPath(roomId) {
	if (typeof roomId !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(roomId))
		return null;
	return '/chat/' + roomId.toLowerCase();
}

self.addEventListener('push', (event) => {
	let payload;
	try {
		payload = event.data?.json();
	} catch {
		return;
	}
	if (payload?.type !== 'chat-message' || !chatRoomPath(payload.roomId)) return;
	event.waitUntil(
		self.registration.showNotification('골라바유 채팅', {
			body: '새 메시지가 도착했어요.',
			icon: '/icon.png',
			tag: 'chat-' + payload.roomId,
			data: { roomId: payload.roomId }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const path = chatRoomPath(event.notification.data?.roomId);
	if (!path) return;
	event.waitUntil(openChatRoom(path));
});

async function openChatRoom(path) {
	const destination = new URL(path, self.location.origin).href;
	const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
	const existing = windows.find((client) => client.url === destination);
	if (existing) {
		try {
			// 알림을 받은 후 계정을 바꿨을 수 있으므로 서버에서 참여 권한을 다시 확인한다.
			const current = await existing.navigate(destination);
			if (current) {
				await current.focus();
				return;
			}
		} catch {
			/* 창이 닫힌 경우 새로 연다. */
		}
	}
	await self.clients.openWindow(destination);
}
