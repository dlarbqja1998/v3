import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { neon } from '@neondatabase/serverless';
import { prototypeNames } from '../src/lib/domain/community-prototype';
import { DEVELOPMENT_DATABASE } from '../src/lib/server/dev-access';

// 먼저 인자 없이 대상을 확인한다. --apply는 개발 DB에 새 스키마가 필요할 때만 사용한다.
async function prepare() {
	if (process.argv.slice(2).some(arg => arg !== '--apply')) throw new Error('옵션을 확인해 주세요.');
	const runtime = new URL(JSON.parse(readFileSync('.local/dev-server/worker-secrets.json', 'utf8')).DATABASE_URL);
	const owner = new URL(parse(readFileSync('.env', 'utf8')).DATABASE_URL);
	const host = (url: URL) => url.hostname.replace('-pooler.', '.');
	if (runtime.pathname !== '/' + DEVELOPMENT_DATABASE || runtime.username !== 'golabau_dev_app' ||
		host(owner) !== host(runtime) || !host(runtime).endsWith('.neon.tech')) {
		throw new Error('개발 DB 연결 대상을 확인해 주세요.');
	}
	// 소유자 연결은 개발 DB 이름으로 고정한 뒤에만 생성한다.
	owner.hostname = host(runtime);
	owner.pathname = '/' + DEVELOPMENT_DATABASE;
	owner.search = '';
	const sql = neon(owner.href);
	const [target] = await sql.query(`
		SELECT current_database() AS db, to_regnamespace('chat_demo') IS NOT NULL AS ready
	`, []);
	if (target.db !== DEVELOPMENT_DATABASE) throw new Error('다른 DB에는 적용할 수 없습니다.');
	if (!target.ready && !process.argv.includes('--apply')) {
		console.log('개발 DB에서 새 테스트 스키마를 만들 준비가 됐습니다.');
		return;
	}
	if (!target.ready) {
		const inquiry = readFileSync('drizzle/0006_my_page_service_hub.sql', 'utf8')
			.split('--> statement-breakpoint').find(s => s.includes('CREATE TABLE "support_inquiries"'));
		if (!inquiry) throw new Error('신고 테이블 정의를 찾을 수 없습니다.');
		const chat = readFileSync('drizzle/0014_common_chat.sql', 'utf8')
			.replaceAll('"public".', '"chat_demo".')
			.split('--> statement-breakpoint').filter(s => s.trim());
		const ddl = [
			'CREATE SCHEMA chat_demo',
			'SET LOCAL search_path TO chat_demo',
			'CREATE TABLE users(id integer PRIMARY KEY, nickname text NOT NULL)',
			inquiry, ...chat,
			`CREATE TABLE community_demo_requests (
				post_id text NOT NULL, applicant integer NOT NULL REFERENCES users(id),
				status text NOT NULL CHECK (status IN ('pending','accepted','declined')),
				room_id uuid REFERENCES chat_rooms(id), PRIMARY KEY(post_id, applicant)
			)`,
			'GRANT USAGE ON SCHEMA chat_demo TO golabau_dev_app',
			'GRANT SELECT ON ALL TABLES IN SCHEMA chat_demo TO golabau_dev_app',
			'GRANT INSERT, UPDATE ON community_demo_requests, chat_rooms, chat_members TO golabau_dev_app',
			'GRANT INSERT ON chat_messages, support_inquiries TO golabau_dev_app',
			'GRANT INSERT, DELETE ON chat_blocks TO golabau_dev_app'
		];
		await sql.transaction([
			...ddl.map(statement => sql.query(statement, [])),
			...prototypeNames.map((name, i) => sql.query('INSERT INTO users VALUES ($1,$2)', [i + 1, name]))
		]);
	}
	const app = neon(runtime.href);
	const [verified] = await app.query(`SELECT current_database() AS db, current_user AS role,
		(SELECT count(*)::int FROM chat_demo.users) AS accounts,
		(SELECT count(*)::int FROM information_schema.tables WHERE table_schema='chat_demo') AS tables,
		(SELECT count(*)::int FROM pg_constraint WHERE connamespace = 'chat_demo'::regnamespace
			AND contype='f' AND confrelid::regclass::text NOT LIKE 'chat_demo.%') AS foreign_links`, []);
	if (verified.db !== DEVELOPMENT_DATABASE || verified.role !== 'golabau_dev_app' ||
		verified.accounts !== prototypeNames.length || verified.tables !== 7 || verified.foreign_links !== 0)
		throw new Error('테스트 계정 및 테이블 연결을 확인해 주세요.');
	console.log('개발 DB에 분리된 테스트 테이블 7개와 계정 3개를 확인했습니다.');
}

prepare().catch(error => {
	// DB 연결 정보를 로그에 남기지 않는다.
	console.error('개발 채팅 준비 실패', error.code ?? (error.constructor === Error ? error.message : error.name));
	process.exitCode = 1;
});
