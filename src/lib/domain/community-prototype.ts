import type { ChatSource } from './chat';

export const communityFeatures = [
	{ id: 'contest', name: '공모전', icon: 'edit' },
	{ id: 'instating', name: '인스타팅', icon: 'post_office' },
	{ id: 'roommate', name: '기숙사 룸메이트', icon: 'home' }
] as const;

export const prototypeNames = ['하늘', '다온', '가람'];

export type CommunityPost = {
	id: string;
	source: ChatSource;
	owner: number;
	title: string;
	context: string;
	description: string;
	filter: string;
};

export const prototypePosts: CommunityPost[] = [
	{ id: 'dorm-jayu', source: 'roommate', owner: 2, title: '평일에는 일찍 자는 룸메이트를 찾아요', context: '자유관 · 2인실 희망', description: '보통 밤 11시에 자고 아침 7시에 일어나요. 비흡연이고, 청소는 일주일에 한 번 같이 정하면 좋겠어요.', filter: '자유관' },
	{ id: 'dorm-jinri', source: 'roommate', owner: 1, title: '각자의 생활 리듬을 존중하고 싶어요', context: '진리관 · 3인실 희망', description: '조용히 책 읽는 걸 좋아해요. 늦게 들어오는 날은 미리 알려드리고, 공용 물건은 상의해서 쓰고 싶어요.', filter: '진리관' },
	{ id: 'note-exhibit', source: 'instating', owner: 2, title: '전시 보고 맛있는 거 먹으러 갈 사람?', context: 'INFJ · 전시 관람', description: '작은 전시를 보고 마음에 든 작품 이야기를 나누고 싶어요.', filter: 'INFJ' },
	{ id: 'note-walk', source: 'instating', owner: 1, title: '공강에 캠퍼스 한 바퀴 걸어요', context: 'ENFP · 산책', description: '도서관 앞에서 만나 산책하고 커피도 같이 마셔요.', filter: 'ENFP' },
	{ id: 'contest-campus', source: 'contest', owner: 3, title: '캠퍼스 생활을 바꾸는 아이디어 공모전', context: '기획 · 대학생 · 팀 참가', description: '캠퍼스의 불편을 찾아 서비스 아이디어를 제안해요. 캠퍼스 아이디어팀에서 기획과 디자인을 함께할 팀원을 찾아요.', filter: '접수 중' },
	{ id: 'contest-brand', source: 'contest', owner: 2, title: '지역 브랜드 디자인 공모전', context: '디자인 · 대학생 · 팀 참가', description: '지역의 이야기를 담은 브랜드를 제안하는 예시 공고예요. 모집을 시작하면 팀에 신청할 수 있어요.', filter: '접수 예정' }
];
