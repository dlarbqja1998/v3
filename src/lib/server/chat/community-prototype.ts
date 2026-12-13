import { error } from '@sveltejs/kit';
import type { CommunityPost } from '$lib/domain/community-prototype';
import { openMatchedChat, type ChatDatabase } from './store';

export type PrototypeRequest = {
	post_id: string;
	applicant: number;
	status: 'pending' | 'accepted' | 'declined';
	room_id: string | null;
};

export async function prototypeRequests(db: ChatDatabase, posts: CommunityPost[], user: number) {
	const [rows, taken] = await db([
		['SELECT * FROM community_demo_requests WHERE post_id = ANY($1) AND (applicant=$2 OR post_id = ANY($3)) ORDER BY applicant',
			[posts.map(p => p.id), user, posts.filter(p => p.owner === user).map(p => p.id)]],
		["SELECT DISTINCT post_id FROM community_demo_requests WHERE post_id = ANY($1) AND status='accepted'",
			[posts.filter(p => p.source !== 'contest').map(p => p.id)]]
	]);
	return { requests: rows as PrototypeRequest[], taken: taken.map(r => String(r.post_id)) };
}

// 같은 글의 신청과 수락을 직렬화하고, 방 생성까지 한 트랜잭션에서 확정한다.
export async function actOnPrototype(db: ChatDatabase, post: CommunityPost, user: number, action: string, applicant: number) {
	if (post.source === 'contest' && post.filter !== '접수 중') error(409, '아직 접수 기간이 아니에요.');
	const deciding = action === 'accept' || action === 'decline';
	const taking = action === 'take';
	if (deciding ? post.owner !== user : post.owner === user) error(403, '이 글에서 할 수 없는 동작이에요.');
	if (post.source === 'instating' ? !taking : !deciding && action !== 'apply') error(400, '동작을 확인해 주세요.');
	const member = deciding ? applicant : user;
	const { requests, taken } = await prototypeRequests(db, [post], user);
	const existing = requests.find(r => r.applicant === member);
	if (deciding && !existing) error(404, '신청을 찾을 수 없어요.');
	if (existing?.status === 'accepted') return existing.room_id;
	if (existing?.status === 'declined') {
		if (action === 'decline') return null;
		error(409, '이미 마감된 신청이에요.');
	}
	if (taken.length) error(409, '다른 학생과 매칭이 완료됐어요.');
	if (action === 'apply') {
		await db([["INSERT INTO community_demo_requests(post_id,applicant,status) VALUES ($1,$2,'pending') ON CONFLICT DO NOTHING", [post.id, user]]]);
		return null;
	}
	if (action === 'decline') {
		await db([["UPDATE community_demo_requests SET status='declined' WHERE post_id=$1 AND applicant=$2", [post.id, member]]]);
		return null;
	}
	const room = await openMatchedChat(db, {
		source: post.source, key: 'campus-demo:' + post.id,
		title: post.source === 'roommate' ? post.context : post.title,
		members: [post.owner, member], group: post.source === 'contest'
	});
	await db([[
		`INSERT INTO community_demo_requests(post_id,applicant,status,room_id) VALUES ($1,$2,'accepted',$3)
		ON CONFLICT (post_id,applicant) DO UPDATE SET status='accepted',room_id=excluded.room_id`, [post.id, member, room]
	]]);
	if (post.source === 'roommate')
		await db([["UPDATE community_demo_requests SET status='declined' WHERE post_id=$1 AND status='pending'", [post.id]]]);
	return room;
}
