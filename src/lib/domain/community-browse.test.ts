import { describe, expect, it } from 'vitest';
import type { ChatSource } from './chat';
import { activityFor, browseState, campusHref, compareRoommate, deadline, sampleDate, visiblePosts, type CommunityRequest } from './community-browse';
import { contestStates, type Contest } from './community-prototype';
import { prototypePosts } from '$lib/server/chat/community-samples';

function list(source: ChatSource, params: Record<string, string> = {}, taken: string[] = [], user = 1) {
	const state = browseState(source, new URLSearchParams(params));
	return visiblePosts(prototypePosts.filter(p => p.source === source), state, taken, user);
}

describe('매칭 예시 탐색', () => {
	it('기존 글 번호와 작성자를 보존하고 예시마다 고유한 번호를 쓴다', () => {
		expect(new Set(prototypePosts.map(p => p.id)).size).toBe(prototypePosts.length);
		const owners = Object.fromEntries(prototypePosts.map(p => [p.id, p.owner]));
		expect(owners).toMatchObject({
			'dorm-jayu': 2, 'dorm-jinri': 1, 'note-exhibit': 2, 'note-walk': 1,
			'contest-campus': 3, 'contest-brand': 2
		});
	});

	it('공모전은 상태별로 모으고 분야와 대상을 함께 적용해 마감일 순으로 보여 준다', () => {
		for (const filter of contestStates) {
			expect(list('contest', { filter }).length).toBeGreaterThan(0);
			expect(list('contest', { filter }).every(p => p.filter === filter)).toBe(true);
		}
		const open = list('contest') as Contest[];
		expect(open.map(p => p.closes)).toEqual([7, 15, 23]);
		expect(list('contest', { category: '개발', audience: '대학생' })).toEqual([]);
		expect(list('contest', { category: '개발', audience: '누구나' }).map(p => p.id)).toEqual(['contest-local']);
		expect(sampleDate('2026-12-31', 1)).toBe('01.01');
		expect(deadline(open[0], '2026-12-31')).toBe('D-7 · 01.07 마감');
	});

	it('포스트잇은 성별과 MBTI를 조합하고 이미 떼어 간 글을 제외한다', () => {
		const filters = { filter: '여성', mbti: 'INFJ' };
		expect(list('instating', filters).map(p => p.id)).toEqual(['note-exhibit']);
		expect(list('instating', filters, ['note-exhibit'])).toHaveLength(0);
		expect(list('instating', filters, [], 2)).toHaveLength(0);
		expect(list('instating', { filter: 'INFJ' })).toEqual(list('instating', filters));
		expect(list('instating', { filter: '남성', mbti: 'INFJ' })).toHaveLength(0);
	});

	it('룸메이트 추천은 본인과 마감된 글을 빼고 필수 조건을 지킨 뒤 선호가 맞는 순으로 정렬한다', () => {
		const recommended = list('roommate', { tab: 'recommend' }, ['dorm-jayu'], 2);
		expect(recommended.map(p => p.id)).toEqual(['dorm-jinri', 'dorm-mirae']);
		const more = list('roommate', { tab: 'recommend', required: '', size: '4인실' });
		expect(more.map(p => p.id)).toEqual(['dorm-jeongui']);
		const profile = recommended[1];
		if (profile.source !== 'roommate') throw new Error('프로필이 필요합니다.');
		const result = compareRoommate(profile, ['smoke', 'calls', 'sound']);
		expect(result.matched.map(h => h.key)).toEqual(['sleep']);
		expect(result.different.map(h => h.key)).toEqual(['clean']);
		expect(list('roommate', { tab: 'recommend', required: 'clean', filter: '미래관' })).toEqual([]);
		expect(list('roommate', { tab: 'recommend' }, ['dorm-jayu'], 1).some(p => p.id === 'dorm-jayu')).toBe(false);
	});

	it('생활관부터 펼치는 조건 화면은 룸메이트 추천에서만 연다', () => {
		const params = new URLSearchParams({ tab: 'recommend', panel: 'residence', size: '2인실' });
		const target = (source: ChatSource) => new URL(campusHref(source, params), 'https://example.test').searchParams;
		expect(target('roommate').get('panel')).toBe('residence');
		expect(target('contest').has('panel')).toBe(false);
		expect(target('instating').has('panel')).toBe(false);
		params.delete('tab');
		expect(target('roommate').has('panel')).toBe(false);
	});

	it('필터 복귀 주소에는 검증된 조건과 선택한 글만 보존한다', () => {
		const params = new URLSearchParams({ tab: 'recommend', filter: '자유관', size: '2인실',
			required: 'sound,smoke,invalid', panel: 'filter', category: '기획', next: '//example.com' });
		const link = campusHref('roommate', params, { post: 'dorm-jayu' });
		const url = new URL(link, 'https://example.test');
		expect(url.pathname).toBe('/chat/campus/roommate');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			tab: 'recommend', filter: '자유관', size: '2인실', required: 'smoke,sound', post: 'dorm-jayu'
		});
		expect(campusHref('roommate', new URLSearchParams('post=//bad&tab=bad&filter=x'))).toBe('/chat/campus/roommate');
	});

	it('모집자에게는 받은 신청을, 신청자에게는 자기 결과와 대화방만 보여 준다', () => {
		const post = prototypePosts.find(p => p.id === 'contest-campus')!;
		const rows: CommunityRequest[] = [
			{ post_id: post.id, applicant: 1, status: 'accepted', room_id: 'team' },
			{ post_id: post.id, applicant: 2, status: 'pending', room_id: null }
		];
		expect(activityFor(post, 1, rows)).toMatchObject({ own: false, room: 'team', peer: 3, label: '매칭 완료' });
		expect(activityFor(post, 2, rows)).toMatchObject({ own: false, room: undefined, label: '수락 대기' });
		expect(activityFor(post, 3, rows)).toMatchObject({ own: true, pending: 1, room: 'team', label: '받은 신청 1건' });
		expect(activityFor(post, 0, rows).entries).toHaveLength(0);
	});
});
