import { env } from '$env/dynamic/private';
import { SignJWT } from 'jose';
import { error } from '@sveltejs/kit';

export async function liveTicket(room: string) {
	if (!env.CHAT_HUB_SECRET) error(503, '실시간 연결을 준비하고 있습니다.');
	return new SignJWT({ room })
		.setProtectedHeader({ alg: 'HS256' })
		.setAudience('chat-live')
		.setExpirationTime('60s')
		.sign(new TextEncoder().encode(env.CHAT_HUB_SECRET));
}

export async function notifyRoom(room: string) {
	if (!env.CHAT_HUB_URL || !env.CHAT_HUB_SECRET) return false;
	try {
		const response = await fetch(new URL('/internal/rooms/' + room, env.CHAT_HUB_URL), {
			method: 'POST',
			headers: { authorization: 'Bearer ' + env.CHAT_HUB_SECRET },
			signal: AbortSignal.timeout(3000)
		});
		return response.ok;
	} catch {
		return false;
	}
}
