export const communityFeatures = [
	{ id: 'contest', name: '공모전', icon: 'administration' },
	{ id: 'instating', name: '인스타팅', icon: 'edit' },
	{ id: 'roommate', name: '기숙사 룸메이트', icon: 'home' }
] as const;

export const prototypeNames = ['하늘', '다온', '가람'];
export const contestStates = ['접수 중', '접수 예정', '마감', '확인 필요'] as const;
export const residences = ['자유관', '정의관', '진리관', '미래관'] as const;

type Sample = {
	id: string;
	owner: number;
	title: string;
	context: string;
	description: string;
};

export type Contest = Sample & {
	source: 'contest';
	filter: (typeof contestStates)[number];
	category: '기획' | '디자인' | '개발' | '창업';
	audience: '대학생' | '누구나';
	host: string;
	team: string;
	required: string;
	reward: string;
	// 실제 공고와 혼동하지 않도록 오늘을 기준으로 한 예시 일정을 쓴다.
	opens: number | null;
	closes: number | null;
};

export type Note = Sample & {
	source: 'instating';
	filter: string;
	gender: '여성' | '남성';
	preferred: string[];
};

export type Roommate = Sample & {
	source: 'roommate';
	filter: (typeof residences)[number];
	size: number;
	gender: '여성' | '남성';
	year: number;
	sleep: string;
	wake: string;
	smoke: string;
	clean: string;
	calls: string;
	sound: string;
	lifestyle: string;
};

export type CommunityPost = Contest | Note | Roommate;
