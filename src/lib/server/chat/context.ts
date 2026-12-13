import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { error, type RequestEvent } from '@sveltejs/kit';
import { neon } from '@neondatabase/serverless';
import type { ChatDatabase } from './store';
import { chatDemo, demoUser } from './demo';

export async function chatContext(event: RequestEvent) {
	const demo = chatDemo(event);
	if (demo) {
		const user = demoUser(event.cookies);
		if (!user) error(401, '테스트 계정을 선택해 주세요.');
		return { user, db: demo.db, demo };
	}
	if (dev && env.CHAT_LOCAL_DEMO === '1') error(404, '로컬에서만 열 수 있습니다.');
	if (!event.locals.user) error(401, '로그인이 필요합니다.');
	if (!env.DATABASE_URL || !env.CHAT_HUB_URL || !env.CHAT_HUB_SECRET)
		error(503, '채팅을 준비하고 있습니다.');
	const sql = neon(env.DATABASE_URL);
	const db: ChatDatabase = async (statements) =>
		sql.transaction(statements.map(([query, args]) => sql.query(query, args)));
	return { user: event.locals.user.id, db, demo: null };
}
