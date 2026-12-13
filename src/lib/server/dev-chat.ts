import { Client, neon } from '@neondatabase/serverless';
import type { ChatDemo } from './chat/demo';
import type { ChatDatabase } from './chat/store';
import { DEVELOPMENT_DATABASE, DEVELOPMENT_HOST } from './dev-access';

// public을 검색 경로에 넣지 않는다. 테스트 테이블이 없어도 회원 테이블로 대체되지 않는다.
const demoSchema = 'SET LOCAL search_path TO chat_demo';

export function developmentChat(databaseUrl: string, notify: NonNullable<ChatDemo['notify']>): ChatDemo {
	const database = new URL(databaseUrl);
	if (database.pathname !== '/' + DEVELOPMENT_DATABASE || database.username !== 'golabau_dev_app')
		throw new Error('채팅 테스트는 개발 DB에서만 실행할 수 있습니다.');

	return {
		notify,
		async db(statements) {
			const sql = neon(databaseUrl);
			const [, ...rows] = await sql.transaction([
				sql.query(demoSchema, []),
				...statements.map(([query, args]) => sql.query(query, args))
			]);
			return rows;
		},
		async transaction(post, work) {
			const client = new Client({ connectionString: databaseUrl });
			try {
				await client.connect();
				await client.query('BEGIN');
				try {
					await client.query(demoSchema);
					// 동일 글에 동시에 신청해도 첫 번째 수락 결과를 읽고 다음 요청을 판단한다.
					await client.query("SELECT pg_advisory_xact_lock(hashtext('chat_demo'), hashtext($1))", [post]);
					const db: ChatDatabase = async (statements) => {
						const rows = [];
						for (const [query, args] of statements) rows.push((await client.query(query, args)).rows);
						return rows;
					};
					const result = await work(db);
					await client.query('COMMIT');
					return result;
				} catch (error) {
					await client.query('ROLLBACK');
					throw error;
				}
			} finally {
				await client.end();
			}
		}
	};
}

// 팀 접속 인증을 거친 뒤에도 테스트 계정의 방 참여 권한을 확인하고 연결한다.
export async function developmentSocket(
	request: Request,
	check: (request: Request) => Promise<Response>,
	upgrade: (room: string) => Promise<Response>
) {
	const url = new URL(request.url);
	const match = /^\/chat\/socket\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.exec(url.pathname);
	if (!match || request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
		return new Response(null, { status: 400 });
	if (url.origin !== 'https://' + DEVELOPMENT_HOST || request.headers.get('Origin') !== url.origin ||
		request.headers.get('Sec-WebSocket-Protocol') !== 'golabau-chat')
		return new Response(null, { status: 403 });
	const room = match[1];
	const membership = await check(new Request(url.origin + '/chat/' + room + '/messages?connect', {
		headers: { cookie: request.headers.get('cookie') ?? '' }
	}));
	if (membership.status !== 204) return new Response(null, { status: 403 });
	return upgrade(room);
}
