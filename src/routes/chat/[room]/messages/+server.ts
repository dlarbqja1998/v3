import { error, json } from '@sveltejs/kit';
import { chatContext } from '$lib/server/chat/context';
import { liveTicket, notifyRoom } from '$lib/server/chat/live';
import { roomFor, messagesFor, sendMessage, markRead, setDirectBlock } from '$lib/server/chat/store';
import { isChatId } from '$lib/domain/chat';
import type { RequestHandler } from './$types';

function cursor(value: unknown) {
	const n = Number(value);
	if (!Number.isInteger(n) || n < 0 || n > 2147483647) error(400, '메시지 위치를 확인해 주세요.');
	return n;
}
export const GET: RequestHandler = async (event) => {
	const { db, user, demo } = await chatContext(event);
	const room = await roomFor(db, user, event.params.room);
	if (event.url.searchParams.has('connect')) {
		if (demo?.notify) return new Response(null, { status: 204 });
		return json({ ticket: await liveTicket(room.id) });
	}
	const before = cursor(event.url.searchParams.get('before'));
	const after = event.url.searchParams.has('after')
		? cursor(event.url.searchParams.get('after'))
		: undefined;
	if (before && after !== undefined) error(400, '조회 방향을 확인해 주세요.');
	return json({ room, messages: await messagesFor(db, user, room.id, before, after) });
};
export const POST: RequestHandler = async (event) => {
	const { db, user, demo } = await chatContext(event);
	const notify = demo?.notify ?? notifyRoom;
	const room = event.params.room;
	if (!isChatId(room)) error(404);
	const data = await event.request.json().catch(() => null);
	if (!data || typeof data !== 'object') error(400, '요청 내용을 확인해 주세요.');
	switch (data.action) {
		case 'read':
			await markRead(db, user, room, cursor(data.through));
			return json({ ok: true });
		case 'block':
		case 'unblock':
			await setDirectBlock(db, user, room, data.action === 'block');
			await notify(room);
			return json({ ok: true });
		case 'report': {
			const seq = cursor(data.sequence);
			const reason = typeof data.reason === 'string' ? data.reason.trim() : '';
			if (!reason || reason.length > 300) error(400, '신고 사유를 1~300자로 입력해 주세요.');
			const [, reported] = await db([
				[
					`SELECT r.id FROM chat_rooms r JOIN chat_members me ON me.room_id=r.id
					WHERE r.id=$1 AND me.user_id=$2 FOR UPDATE OF r`,
					[room, user]
				],
				[
					`INSERT INTO support_inquiries(user_id,category,title,content)
					SELECT $2,'OTHER','채팅 메시지 신고',concat('대화방 ',m.room_id,' / 메시지 ',m.sequence,' / 보낸 회원 ',m.sender_id,chr(10),m.body,chr(10),'신고 사유 ', $4::text)
					FROM chat_messages m JOIN chat_members p ON p.room_id=m.room_id AND p.user_id=$2
					WHERE m.room_id=$1 AND m.sequence=$3 AND m.sender_id IS DISTINCT FROM $2
					AND NOT EXISTS (SELECT 1 FROM support_inquiries WHERE user_id=$2 AND title='채팅 메시지 신고'
					AND starts_with(content,concat('대화방 ',m.room_id,' / 메시지 ',m.sequence,' / '))) RETURNING id`,
					[room, user, seq, reason]
				]
			]);
			if (!reported.length)
				error(409, '신고 대상을 확인해 주세요. 이미 접수한 메시지는 다시 신고할 수 없습니다.');
			return json({ ok: true });
		}
		case 'send': {
			// 다른 탭에서 로그인 계정이 바뀌면 이전 계정의 대기 메시지는 보내지 않는다.
			if (data.expectedUser !== undefined && data.expectedUser !== user)
				error(409, '로그인 계정이 바뀌었습니다. 채팅방을 다시 열어 주세요.');
			const limit = await event.platform?.env?.PUBLIC_WRITE_RATE_LIMITER?.limit({
				key: 'chat-send:' + user
			});
			if (limit && !limit.success) error(429, '잠시 후 다시 보내 주세요.');
			const sequence = await sendMessage(db, user, room, data.clientId, data.body);
			const notified = await notify(room);
			return json({ sequence, notified });
		}
		default:
			error(400, '지원하지 않는 채팅 동작입니다.');
	}
};
