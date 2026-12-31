import { error } from '@sveltejs/kit';
import {
	CHAT_BODY_LIMIT,
	CHAT_PAGE_SIZE,
	isChatId,
	type ChatMessage,
	type ChatRoom,
	type ChatSource
} from '$lib/domain/chat';

type Statement = [string, unknown[]];
export type ChatDatabase = (statements: Statement[]) => Promise<Record<string, unknown>[][]>;

// 매칭 서비스에서 수락을 확정한 뒤 호출한다. 참여자 명단을 클라이언트에서 받지 않는다.
export async function openMatchedChat(
	db: ChatDatabase,
	match: {
		source: ChatSource;
		key: string;
		title: string;
		members: number[];
		group?: boolean;
	}
) {
	const members = [...new Set(match.members)];
	if (
		members.length < 2 ||
		(!match.group && members.length !== 2) ||
		!match.key.trim() ||
		!match.title.trim()
	) {
		throw new Error('채팅 매칭 정보를 확인해 주세요.');
	}
	const statements: Statement[] = [
		[
			`WITH created AS (
			INSERT INTO chat_rooms(source, source_key, title, is_group) VALUES ($1,$2,$3,$4)
			ON CONFLICT (source,source_key) DO NOTHING RETURNING id
		) INSERT INTO chat_members(room_id,user_id)
			SELECT created.id, member FROM created CROSS JOIN unnest($5::int[]) member`,
			[match.source, match.key, match.title, !!match.group, members]
		]
	];
	if (match.group) {
		statements.push([
			`INSERT INTO chat_members(room_id,user_id)
			SELECT r.id, member FROM chat_rooms r CROSS JOIN unnest($3::int[]) member
			WHERE r.source=$1 AND r.source_key=$2 AND r.is_group ON CONFLICT DO NOTHING`,
			[match.source, match.key, members]
		]);
	}
	statements.push([
		'SELECT id FROM chat_rooms WHERE source=$1 AND source_key=$2',
		[match.source, match.key]
	]);
	const results = await db(statements);
	return String(results[results.length - 1][0].id);
}

const blockCondition = `EXISTS (SELECT 1 FROM chat_blocks b JOIN chat_members other
	ON other.room_id=r.id AND other.user_id<>me.user_id
	WHERE (b.user_id=me.user_id AND b.blocked_id=other.user_id)
	OR (b.user_id=other.user_id AND b.blocked_id=me.user_id))`;

export async function roomsFor(db: ChatDatabase, user: number, room?: string) {
	if (room && !isChatId(room)) error(404, '대화방을 찾을 수 없습니다.');
	const [rows] = await db([
		[
			`SELECT r.id, r.source, r.title, r.is_group AS "group",
		CASE WHEN r.is_group THEN r.title ELSE coalesce((
			SELECT u.nickname FROM chat_members p JOIN users u ON u.id=p.user_id
			WHERE p.room_id=r.id AND p.user_id<>me.user_id LIMIT 1), '탈퇴한 사용자') END AS name,
		(NOT r.is_group AND ${blockCondition}) AS blocked,
		(NOT r.is_group AND EXISTS (SELECT 1 FROM chat_blocks b JOIN chat_members p ON p.user_id=b.blocked_id
			WHERE p.room_id=r.id AND b.user_id=me.user_id)) AS "blockedByMe",
		coalesce(latest.sequence>me.read_through AND latest.sender_id IS DISTINCT FROM me.user_id,false) AS unread,
		latest.body AS "lastBody", latest.created_at AS "lastAt",
		substring(r.source_key FROM '^campus-demo:([a-z0-9-]+)$') AS "prototypeId"
		FROM chat_rooms r JOIN chat_members me ON me.room_id=r.id
		LEFT JOIN LATERAL (SELECT sequence,body,sender_id,created_at FROM chat_messages WHERE room_id=r.id
			ORDER BY sequence DESC LIMIT 1) latest ON true
		WHERE me.user_id=$1 ${room ? 'AND r.id=$2' : ''} ORDER BY r.updated_at DESC, r.id`,
			room ? [user, room] : [user]
		]
	]);
	return rows.map(row => ({
		...row,
		lastAt: row.lastAt ? new Date(row.lastAt as string | Date).toISOString() : null
	})) as ChatRoom[];
}

export async function roomFor(db: ChatDatabase, user: number, room: string) {
	const [result] = await roomsFor(db, user, room);
	if (!result) error(404, '대화방을 찾을 수 없습니다.');
	return result;
}

export async function messagesFor(
	db: ChatDatabase,
	user: number,
	room: string,
	before = 0,
	after?: number
) {
	const [rows] = await db([
		[
			`SELECT m.sequence, m.sender_id AS "senderId", m.body,
		coalesce(u.nickname,'탈퇴한 사용자') AS name, m.created_at AS "sentAt"
		FROM chat_messages m JOIN chat_members p ON p.room_id=m.room_id AND p.user_id=$2
		LEFT JOIN users u ON u.id=m.sender_id WHERE m.room_id=$1
		AND ($3::int=0 OR m.sequence<$3) AND m.sequence>$4
		ORDER BY m.sequence ${after !== undefined ? 'ASC' : 'DESC'} LIMIT $5`,
			[room, user, before, after ?? 0, CHAT_PAGE_SIZE]
		]
	]);
	const messages = rows.map((row) => ({
		...row,
		sentAt: new Date(row.sentAt as string | Date).toISOString()
	})) as ChatMessage[];
	return after !== undefined ? messages : messages.reverse();
}

export async function markRead(db: ChatDatabase, user: number, room: string, through: number) {
	await db([
		[
			`UPDATE chat_members p SET read_through=$3 WHERE room_id=$1 AND user_id=$2 AND read_through<$3
		AND EXISTS (SELECT 1 FROM chat_messages WHERE room_id=p.room_id AND sequence=$3)`,
			[room, user, through]
		]
	]);
}

function lockRoom(user: number, room: string): Statement {
	return [
		`SELECT r.id FROM chat_rooms r JOIN chat_members p ON p.room_id=r.id
		WHERE r.id=$1 AND p.user_id=$2 FOR UPDATE OF r`,
		[room, user]
	];
}

export async function sendMessage(
	db: ChatDatabase,
	user: number,
	room: string,
	clientId: unknown,
	input: unknown
) {
	const body = typeof input === 'string' ? input.trim() : '';
	if (!isChatId(clientId) || !body || body.includes('\0') || body.length > CHAT_BODY_LIMIT)
		error(400, '메시지를 1~1,000자로 입력해 주세요.');
	// 같은 방의 전송·차단을 직렬화한다. 재전송이면 기존 메시지 번호를 반환한다.
	const [membership, , sent] = await db([
		lockRoom(user, room),
		[
			`WITH next AS (UPDATE chat_rooms r SET sequence=r.sequence+1, updated_at=now()
			FROM chat_members me WHERE me.room_id=r.id AND r.id=$1 AND me.user_id=$2
			AND (r.is_group OR (NOT ${blockCondition} AND EXISTS
				(SELECT 1 FROM chat_members p WHERE p.room_id=r.id AND p.user_id<>me.user_id)))
			AND NOT EXISTS (SELECT 1 FROM chat_messages WHERE room_id=r.id AND sender_id=$2 AND client_id=$3)
			RETURNING r.sequence)
			INSERT INTO chat_messages(room_id,sequence,sender_id,client_id,body) SELECT $1,sequence,$2,$3,$4 FROM next`,
			[room, user, clientId, body]
		],
		[
			'SELECT sequence FROM chat_messages WHERE room_id=$1 AND sender_id=$2 AND client_id=$3',
			[room, user, clientId]
		]
	]);
	if (!membership.length) error(404, '대화방을 찾을 수 없습니다.');
	if (!sent.length) error(403, '이 대화방에서는 메시지를 보낼 수 없습니다.');
	return Number(sent[0].sequence);
}

export async function setDirectBlock(db: ChatDatabase, user: number, room: string, block: boolean) {
	const peer = `SELECT p.user_id FROM chat_members p JOIN chat_rooms r ON r.id=p.room_id AND NOT r.is_group
		WHERE p.room_id=$1 AND p.user_id<>$2 AND EXISTS
		(SELECT 1 FROM chat_members me WHERE me.room_id=r.id AND me.user_id=$2)`;
	const [, rows] = await db([
		lockRoom(user, room),
		[peer, [room, user]],
		[
			block
				? `INSERT INTO chat_blocks(user_id,blocked_id) SELECT $2, peer.user_id FROM (${peer}) peer ON CONFLICT DO NOTHING`
				: `DELETE FROM chat_blocks WHERE user_id=$2 AND blocked_id IN (${peer})`,
			[room, user]
		]
	]);
	if (!rows.length) error(404, '일대일 대화 상대를 찾을 수 없습니다.');
}
