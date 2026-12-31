import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prototypePosts } from './community-samples';
import { actOnPrototype, prototypeRequests } from './community-prototype';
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
		await pg.exec(`CREATE TABLE community_demo_requests (
			post_id text NOT NULL, applicant integer NOT NULL REFERENCES users(id),
			status text NOT NULL, room_id uuid REFERENCES chat_rooms(id), PRIMARY KEY(post_id, applicant)
		)`);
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

	it('공모전 신청을 수락한 사람만 동일한 팀 채팅방에 참여한다', async () => {
		const post = prototypePosts.find(p => p.id === 'contest-campus')!;
		for (const member of [1, 2]) {
			await actOnPrototype(db, post, member, 'apply', 0);
			await actOnPrototype(db, post, member, 'apply', 0);
		}
		expect((await prototypeRequests(db, [post], 3)).requests).toHaveLength(2);
		await expect(actOnPrototype(db, post, 2, 'accept', 1)).rejects.toMatchObject({ status: 403 });
		const room = (await actOnPrototype(db, post, 3, 'accept', 1))!;
		await expect(roomFor(db, 2, room)).rejects.toMatchObject({ status: 404 });
		expect(await actOnPrototype(db, post, 3, 'accept', 2)).toBe(room);
		for (const user of [1, 2, 3]) expect((await roomFor(db, user, room)).group).toBe(true);
	});

	it('룸메이트 한 명을 수락하면 다른 신청은 마감하고 같은 신청을 재시도해도 방을 유지한다', async () => {
		const post = prototypePosts.find(p => p.id === 'dorm-jayu')!;
		for (const member of [1, 3]) await actOnPrototype(db, post, member, 'apply', 0);
		const room = await actOnPrototype(db, post, 2, 'accept', 1);
		expect(await actOnPrototype(db, post, 2, 'accept', 1)).toBe(room);
		expect(await roomFor(db, 1, room!)).toMatchObject({ prototypeId: post.id, lastAt: null });
		const state = await prototypeRequests(db, [post], 3);
		expect(state.requests).toEqual([expect.objectContaining({ status: 'declined', room_id: null })]);
		await expect(actOnPrototype(db, post, 2, 'accept', 3)).rejects.toMatchObject({ status: 409 });
	});

	it('신청 기간이 아닌 예시 공고에는 합류 신청을 저장하지 않는다', async () => {
		const disabled = prototypePosts.filter(p => p.source === 'contest' && p.filter !== '접수 중');
		for (const post of disabled) {
			const user = post.owner === 1 ? 2 : 1;
			await expect(actOnPrototype(db, post, user, 'apply', 0)).rejects.toMatchObject({ status: 409 });
			expect((await prototypeRequests(db, [post], user)).requests).toEqual([]);
		}
	});

	it('인스타팅 포스트잇을 가져간 한 사람과 작성자만 같은 방을 본다', async () => {
		const post = prototypePosts.find(p => p.id === 'note-exhibit')!;
		const room = (await actOnPrototype(db, post, 1, 'take', 0))!;
		expect(await actOnPrototype(db, post, 1, 'take', 0)).toBe(room);
		await expect(actOnPrototype(db, post, 3, 'take', 0)).rejects.toMatchObject({ status: 409 });
		expect((await prototypeRequests(db, [post], 2)).requests[0].room_id).toBe(room);
		expect((await prototypeRequests(db, [post], 3)).requests).toHaveLength(0);
		await expect(roomFor(db, 3, room)).rejects.toMatchObject({ status: 404 });
	});

	it('수락 재시도와 같은 두 사람의 다른 매칭을 구분하고 팀 합류는 기존 방을 재사용한다', async () => {
		const match = { source: 'roommate', key: 'match', title: '자유관', members: [1, 2] } as const;
		const create = () => openMatchedChat(db, { ...match, members: [...match.members] });
		const [first, retry] = await Promise.all([create(), create()]);
		expect(first).toBe(retry);
		expect((await roomFor(db, 1, first)).prototypeId).toBeNull();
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
		const latest = (await messagesFor(db, 2, room)).at(-1)!;
		expect(await roomFor(db, 2, room)).toMatchObject({ lastAt: latest.sentAt, lastBody: latest.body });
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
