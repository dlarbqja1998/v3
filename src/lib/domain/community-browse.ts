import type { ChatSource } from './chat';
import { contestStates, residences, type CommunityPost, type Contest, type Roommate } from './community-prototype';

export type CommunityRequest = {
	post_id: string;
	applicant: number;
	status: 'pending' | 'accepted' | 'declined';
	room_id: string | null;
};

export const statusText = { pending: '수락 대기', accepted: '매칭 완료', declined: '신청 종료' };

export const habits = [
	{ key: 'smoke', label: '흡연', value: '비흡연' },
	{ key: 'calls', label: '실내 통화', value: '심야 통화 안 함' },
	{ key: 'sound', label: '소리', value: '이어폰 사용' },
	{ key: 'sleep', label: '취침', value: '00시' },
	{ key: 'clean', label: '청소', value: '주 1회' }
] as const;
export const defaultRequired = ['smoke', 'calls', 'sound'];
export const fields = ['기획', '디자인', '개발', '창업'];
export const audiences = ['대학생', '누구나'];
export const genders = ['여성', '남성'];
export const roomSizes = ['2인실', '3인실', '4인실'];

export function compareRoommate(item: Roommate, required: string[]) {
	const matches = (habit: (typeof habits)[number]) => item[habit.key] === habit.value;
	const must = habits.filter(h => required.includes(h.key));
	const prefer = habits.filter(h => !required.includes(h.key));
	return {
		eligible: must.every(matches),
		matched: prefer.filter(matches),
		different: prefer.filter(h => !matches(h))
	};
}

function choice(value: string | null, options: readonly string[]) {
	return value && options.includes(value) ? value : '';
}

export function browseState(source: ChatSource, query: URLSearchParams) {
	const filter = query.get('filter');
	const required = query.get('required');
	const types = query.get('mbti') ?? (source === 'instating' ? filter : null);
	return {
		mine: query.get('tab') === 'mine',
		recommend: source === 'roommate' && query.get('tab') === 'recommend',
		filter: source === 'contest' ? choice(filter, contestStates) || contestStates[0]
			: source === 'roommate' ? choice(filter, residences) : choice(filter, genders),
		category: choice(query.get('category'), fields),
		audience: choice(query.get('audience'), audiences),
		mbti: types && /^[EI][NS][FT][PJ]$/.test(types) ? types : '',
		size: choice(query.get('size'), roomSizes),
		required: required === null ? defaultRequired : habits.map(h => h.key).filter(k => required.split(',').includes(k))
	};
}

type BrowseState = ReturnType<typeof browseState>;
export type CampusLink = (changes?: Record<string, string | null>) => string;

// 방·계정 전환 후 돌아갈 주소는 허용한 목록 조건과 글 번호만 조합한다.
export function campusHref(source: ChatSource, query: URLSearchParams, changes: Record<string, string | null> = {}) {
	const params = new URLSearchParams(query);
	for (const [key, value] of Object.entries(changes)) {
		if (value === null) params.delete(key);
		else params.set(key, value);
	}
	const state = browseState(source, params);
	const result = new URLSearchParams();
	if (state.mine || state.recommend) result.set('tab', state.mine ? 'mine' : 'recommend');
	if (state.filter && state.filter !== contestStates[0]) result.set('filter', state.filter);
	if (source === 'contest') {
		if (state.category) result.set('category', state.category);
		if (state.audience) result.set('audience', state.audience);
	}
	if (source === 'roommate') {
		if (state.size) result.set('size', state.size);
		if (state.required.join() !== defaultRequired.join()) result.set('required', state.required.join());
	}
	if (source === 'instating' && state.mbti) result.set('mbti', state.mbti);
	const post = params.get('post');
	if (post && /^[a-z0-9-]{1,64}$/.test(post)) result.set('post', post);
	else if (state.recommend && params.get('panel') === 'residence') result.set('panel', 'residence');
	else if (params.get('panel') === 'filter') result.set('panel', 'filter');
	return '/chat/campus/' + source + (result.size ? '?' + result.toString() : '');
}

export function visiblePosts(posts: CommunityPost[], state: BrowseState, taken: string[], user: number) {
	const filtered = posts.filter(post => {
		if (post.source === 'contest') {
			return post.filter === state.filter && (!state.category || post.category === state.category)
				&& (!state.audience || post.audience === state.audience);
		}
		if (post.source === 'instating') {
			return post.owner !== user && !taken.includes(post.id) && (!state.filter || post.gender === state.filter)
				&& (!state.mbti || post.filter === state.mbti);
		}
		if ((state.filter && post.filter !== state.filter) || (state.size && post.size + '인실' !== state.size)) return false;
		return !state.recommend || (post.owner !== user && !taken.includes(post.id) && compareRoommate(post, state.required).eligible);
	});
	if (state.recommend) {
		const score = (post: CommunityPost) => post.source === 'roommate' ? compareRoommate(post, state.required).matched.length : 0;
		filtered.sort((a, b) => score(b) - score(a));
	} else if (posts[0]?.source === 'roommate') {
		filtered.sort((a, b) => Number(taken.includes(a.id)) - Number(taken.includes(b.id)));
	} else if (posts[0]?.source === 'contest') {
		const end = (post: CommunityPost) => post.source === 'contest' ? post.closes ?? Infinity : Infinity;
		filtered.sort((a, b) => end(a) - end(b));
	}
	return filtered;
}

export function activityFor(post: CommunityPost, user: number, requests: CommunityRequest[]) {
	const own = post.owner === user;
	const entries = requests.filter(r => r.post_id === post.id && (own || r.applicant === user));
	const accepted = entries.find(r => r.status === 'accepted');
	const pending = entries.filter(r => r.status === 'pending').length;
	const mine = entries.find(r => r.applicant === user);
	let label = mine ? statusText[mine.status] : '';
	if (own) {
		label = post.source === 'instating' ? '공개 중' : post.source === 'contest' ? '내 팀' : '내 글';
		if (accepted) label = '매칭 완료';
		if (pending) label = '받은 신청 ' + pending + '건';
	}
	return { own, entries, pending, mine, label, room: accepted?.room_id, peer: accepted ? own ? accepted.applicant : post.owner : null };
}

export function sampleDate(today: string, offset: number) {
	const date = new Date(today + 'T00:00:00Z');
	date.setUTCDate(date.getUTCDate() + offset);
	return date.toISOString().slice(5, 10).replace('-', '.');
}

export function deadline(post: Contest, today: string) {
	if (post.filter === '접수 예정' && post.opens !== null) return sampleDate(today, post.opens) + ' 시작';
	if (post.closes === null) return '일정 미정';
	return (post.closes > 0 ? 'D-' + post.closes + ' · ' : '') + sampleDate(today, post.closes) + ' 마감';
}
