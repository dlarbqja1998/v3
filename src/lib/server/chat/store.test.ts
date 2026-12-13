import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
	markRead,
	messagesFor,
	openMatchedChat,
	roomFor,
	roomsFor,
	sendMessage,
	setDirectBlock,
	type ChatDatabase
} from './store';

describe('매칭 공통 채팅', () => {
	let pg: PGlite;
	let db: ChatDatabase;
	beforeAll(async () => {
		pg = await PGlite.create();
		await pg.exec(
			"CREATE TABLE users(id int PRIMARY KEY, nickname text); INSERT INTO users VALUES(1,'하늘'),(2,'다온'),(3,'가람')"
		);
		await pg.exec(await readFile('drizzle/0014_common_chat.sql', 'utf8'));
		db = (statements) =>
			pg.transaction(async (tx) => {
				const rows = [];
				for (const [sql, args] of statements)
					rows.push((await tx.query<Record<string, unknown>>(sql, args)).rows);
				return rows;
			});
	}, 30000);
	afterAll(async () => {
		await pg?.close();
	});

	it('수락 재시도와 같은 두 사람의 다른 매칭을 구분하고 팀 합류는 기존 방을 재사용한다', async () => {
		const match = { source: 'roommate', key: 'match', title: '자유관', members: [1, 2] } as const;
		const create = () => openMatchedChat(db, { ...match, members: [...match.members] });
		const [first, retry] = await Promise.all([create(), create()]);
		expect(first).toBe(retry);
		expect(await openMatchedChat(db, { ...match, source: 'instating', members: [1, 2] })).not.toBe(
			first
		);
		await expect(roomFor(db, 3, first)).rejects.toMatchObject({ status: 404 });
		const team = {
			source: 'contest' as const,
			key: 'team',
			title: '공모전',
			group: true,
			members: [1, 2]
		};
		const room = await openMatchedChat(db, team);
		expect(await openMatchedChat(db, { ...team, members: [1, 2, 3] })).toBe(room);
		expect((await roomFor(db, 3, room)).group).toBe(true);
	});
	it('중복 전송·차단·읽음 위치와 재접속 시 30개 단위 조회를 처리한다', async () => {
		const room = await openMatchedChat(db, {
			source: 'roommate',
			key: 'paging',
			title: '정의관',
			members: [1, 2]
		});
		const key = crypto.randomUUID();
		expect(
			await Promise.all([
				sendMessage(db, 1, room, key, '첫 메시지'),
				sendMessage(db, 1, room, key, '첫 메시지')
			])
		).toEqual([1, 1]);
		await expect(sendMessage(db, 3, room, crypto.randomUUID(), '참여자 확인')).rejects.toMatchObject({
			status: 404
		});
		for (let n = 2; n <= 33; n++) await sendMessage(db, 1, room, crypto.randomUUID(), String(n));
		expect((await messagesFor(db, 2, room))[0].sequence).toBe(4);
		expect((await messagesFor(db, 2, room, 4)).map((m) => m.sequence)).toEqual([1, 2, 3]);
		expect((await messagesFor(db, 2, room, 0, 0)).at(-1)?.sequence).toBe(30);
		expect((await messagesFor(db, 2, room, 0, 30)).map((m) => m.sequence)).toEqual([31, 32, 33]);
		expect((await roomsFor(db, 2, room))[0].unread).toBe(true);
		await markRead(db, 2, room, 33);
		await markRead(db, 2, room, 12);
		expect((await roomFor(db, 2, room)).unread).toBe(false);
		await setDirectBlock(db, 2, room, true);
		await expect(sendMessage(db, 1, room, crypto.randomUUID(), '새 메시지')).rejects.toMatchObject({
			status: 403
		});
		await setDirectBlock(db, 2, room, false);
		expect(await sendMessage(db, 1, room, crypto.randomUUID(), '다시 대화')).toBe(34);
	});
});
