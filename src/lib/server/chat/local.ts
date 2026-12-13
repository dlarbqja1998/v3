import { PGlite, type Transaction } from '@electric-sql/pglite';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { ChatDatabase } from './store';

import { prototypeNames } from '$lib/domain/community-prototype';
async function openLocalDatabase() {
	const path = resolve(process.env.CHAT_LOCAL_DATA_DIR || '.wrangler/state/chat-postgres');
	await mkdir(path, { recursive: true });
	const pg = await PGlite.create(path);
	await pg.transaction(async (tx) => {
		const { rows } = await tx.query("SELECT to_regclass('public.chat_rooms') AS ready");
		if ((rows[0] as { ready: string | null }).ready) return;
		await tx.exec('CREATE TABLE users(id integer PRIMARY KEY, nickname text NOT NULL)');
		const support = await readFile(resolve('drizzle/0006_my_page_service_hub.sql'), 'utf8');
		const inquiry = support
			.split('--> statement-breakpoint')
			.find((sql) => sql.includes('CREATE TABLE "support_inquiries"'));
		if (!inquiry) throw new Error('문의 테이블을 준비할 수 없습니다.');
		await tx.exec(inquiry);
		await tx.exec(await readFile(resolve('drizzle/0014_common_chat.sql'), 'utf8'));
		for (const [index, name] of prototypeNames.entries()) {
			await tx.query('INSERT INTO users VALUES($1,$2)', [index + 1, name]);
		}
	});
	await pg.exec(`CREATE TABLE IF NOT EXISTS community_demo_requests (
		post_id text NOT NULL, applicant integer NOT NULL REFERENCES users(id),
		status text NOT NULL CHECK (status IN ('pending','accepted','declined')),
		room_id uuid REFERENCES chat_rooms(id), PRIMARY KEY(post_id, applicant)
	)`);
	return pg;
}

function useTransaction(tx: Transaction): ChatDatabase {
	return async (statements) => {
		const results = [];
		for (const [sql, args] of statements) results.push((await tx.query<Record<string, unknown>>(sql, args)).rows);
		return results;
	};
}

const local = globalThis as typeof globalThis & { golabauLocalPg?: ReturnType<typeof openLocalDatabase> };
async function transaction<T>(work: (db: ChatDatabase) => Promise<T>) {
	const pg = await (local.golabauLocalPg ??= openLocalDatabase());
	return pg.transaction(tx => work(useTransaction(tx)));
}

export const localDatabase = async (): Promise<ChatDatabase> => statements => transaction(db => db(statements));
export { transaction as localChatTransaction };
