import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { error, type RequestEvent } from '@sveltejs/kit';
import { neon } from '@neondatabase/serverless';
import type { ChatDatabase } from './store';

export function localDemo(url: URL) {
	return (
		dev && env.CHAT_LOCAL_DEMO === '1' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
	);
}

export async function chatContext(event: RequestEvent) {
	if (dev && env.CHAT_LOCAL_DEMO === '1' && !localDemo(event.url))
		error(404, '로컬에서만 열 수 있습니다.');
	if (import.meta.env.DEV && localDemo(event.url)) {
		const user = Number(event.cookies.get('chat_demo_user'));
		if (![1, 2, 3].includes(user)) error(401, '로컬 테스트 계정을 선택해 주세요.');
		const { localDatabase } = await import('./local');
		return { user, db: await localDatabase() };
	}
	if (!event.locals.user) error(401, '로그인이 필요합니다.');
	if (!env.DATABASE_URL || !env.CHAT_HUB_URL || !env.CHAT_HUB_SECRET)
		error(503, '채팅을 준비하고 있습니다.');
	const sql = neon(env.DATABASE_URL);
	const db: ChatDatabase = async (statements) =>
		sql.transaction(statements.map(([query, args]) => sql.query(query, args)));
	return { user: event.locals.user.id, db };
}
