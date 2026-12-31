import type { CommunityPost, Note, Roommate } from '$lib/domain/community-prototype';

function profile(input: Omit<Roommate, 'context' | 'source'>): Roommate {
	return { ...input, source: 'roommate', context: input.filter + ' ' + input.size + '인실 희망' };
}

function note(id: string, owner: number, gender: Note['gender'], filter: string, title: string, preferred: string[]): Note {
	return { id, owner, gender, filter, title, preferred, source: 'instating', context: filter, description: title };
}

// 예전 신청과 채팅방이 계속 연결되도록 기존 예시의 식별자와 작성자를 유지한다.
export const prototypePosts: CommunityPost[] = [
	profile({
		id: 'dorm-jayu', owner: 2, filter: '자유관', size: 2, gender: '여성', year: 24,
		title: '평일에는 일찍 자는 룸메이트를 찾아요',
		description: '아침 수업이 많아서 일찍 자는 편이에요. 청소는 요일을 정해서 같이 하면 좋겠어요.',
		sleep: '23시', wake: '07시', smoke: '비흡연', clean: '주 1회', calls: '심야 통화 안 함', sound: '이어폰 사용',
		lifestyle: '가끔 같이 산책해요. 공용 물품은 상의해서 살게요.'
	}),
	profile({
		id: 'dorm-jinri', owner: 1, filter: '진리관', size: 3, gender: '여성', year: 25,
		title: '각자의 생활 리듬을 존중하고 싶어요',
		description: '조용히 책 읽는 걸 좋아해요. 늦게 들어오는 날은 미리 알려드릴게요.',
		sleep: '00시', wake: '08시', smoke: '비흡연', clean: '주 1회', calls: '심야 통화 안 함', sound: '이어폰 사용',
		lifestyle: '서로 공부하는 시간에는 조용히 지내요. 휴지는 같이 써도 좋아요.'
	}),
	profile({
		id: 'dorm-mirae', owner: 3, filter: '미래관', size: 2, gender: '남성', year: 25,
		title: '같이 아침 운동할 친구를 구해요',
		description: '공부는 주로 도서관에서 해요. 아침에 운동장 한 바퀴 같이 걸어도 좋아요.',
		sleep: '00시', wake: '07시', smoke: '비흡연', clean: '2주 1회', calls: '심야 통화 안 함', sound: '이어폰 사용',
		lifestyle: '주말에는 종종 본가에 가요. 세제와 생활용품은 각자 준비해요.'
	}),
	profile({
		id: 'dorm-jeongui', owner: 3, filter: '정의관', size: 4, gender: '남성', year: 25,
		title: '늦게 자는 분이랑 편하게 지내고 싶어요',
		description: '과제 때문에 밤에 작업하는 날이 있어요. 불을 끄는 시간은 미리 정하고 싶어요.',
		sleep: '01시', wake: '09시', smoke: '전자담배', clean: '주 1회', calls: '심야 통화 가끔', sound: '이어폰 사용',
		lifestyle: '손님을 부를 때는 꼭 먼저 물어볼게요. 주말에 같이 청소해요.'
	}),
	profile({
		id: 'dorm-jayu-three', owner: 2, filter: '자유관', size: 3, gender: '여성', year: 24,
		title: '함께 저녁을 먹을 수 있으면 좋아요',
		description: '서로 편하게 인사하고 공강이 겹치면 같이 밥도 먹고 싶어요.',
		sleep: '23시', wake: '08시', smoke: '비흡연', clean: '주 2회', calls: '심야 통화 안 함', sound: '이어폰 사용',
		lifestyle: '아침에는 진동 알람을 써요. 쓰레기는 각자 정리해요.'
	}),
	note('note-exhibit', 2, '여성', 'INFJ', '전시 보고 맛있는 거 먹으러 갈 사람?', ['ENFP', 'INTJ']),
	note('note-meal', 2, '여성', 'ENFJ', '학식 먹고 가볍게 산책할 사람을 찾아요.', ['INFP', 'ISFP']),
	note('note-coffee', 3, '남성', 'ISTJ', '조용한 카페와 산책을 좋아해요.', []),
	note('note-walk', 1, '여성', 'ENFP', '공강에 캠퍼스 한 바퀴 걸어요.', ['INTJ', 'INFJ']),
	note('note-talk', 3, '남성', 'ENTP', '시시콜콜한 얘기부터 진지한 얘기까지.', ['ENFP', 'INFJ']),
	note('note-film', 2, '여성', 'ISFP', '영화 보고 엔딩 크레딧까지 기다리는 편이에요.', []),
	note('note-music', 1, '여성', 'INFP', '서로 요즘 자주 듣는 노래를 추천해 줘요.', ['ENFJ']),
	{
		id: 'contest-campus', source: 'contest', owner: 3, filter: '접수 중', opens: -7, closes: 7,
		title: '캠퍼스 생활을 바꾸는 아이디어 공모전', host: '캠퍼스혁신센터', category: '기획', audience: '대학생',
		context: '재학·휴학 가능 · 개인 또는 팀', team: '캠퍼스 아이디어팀',
		description: '공강에 빈 강의실을 찾는 시간을 줄여 봐요. 학생 인터뷰와 화면 설계를 함께할 팀원을 찾아요.',
		required: '불편했던 경험과 개선 아이디어를 정리한 제안서 1부', reward: '상금과 상장, 선정 아이디어 전시'
	},
	{
		id: 'contest-design', source: 'contest', owner: 2, filter: '접수 중', opens: -5, closes: 15,
		title: '지속가능한 캠퍼스 브랜드 디자인 공모전', host: '캠퍼스디자인센터', category: '디자인', audience: '대학생',
		context: '재학생 · 2~4인 팀', team: '그린캠퍼스 디자인팀',
		description: '텀블러를 자연스럽게 쓰게 만드는 캠페인을 기획해요. 그래픽 디자인과 카피를 함께할 분을 찾아요.',
		required: '브랜드 로고와 캠페인 포스터 시안', reward: '수상작 전시와 디자인 멘토링'
	},
	{
		id: 'contest-local', source: 'contest', owner: 1, filter: '접수 중', opens: -1, closes: 23,
		title: '지역문제 해결 서비스 개발 챌린지', host: '지역혁신센터', category: '개발', audience: '누구나',
		context: '전국 · 개인 또는 팀', team: '동네 한 바퀴',
		description: '골목길의 안전한 귀갓길을 안내하는 지도를 만들어요. 지도 화면과 서버를 개발할 분을 구해요.',
		required: '서비스 소개서와 동작을 확인할 수 있는 시제품', reward: '우수 팀 개발 지원금'
	},
	{
		id: 'contest-brand', source: 'contest', owner: 2, filter: '접수 예정', opens: 3, closes: 31,
		title: '지역 브랜드 디자인 공모전', host: '지역문화센터', category: '디자인', audience: '누구나',
		context: '전국 · 개인 또는 팀', team: '동네 이야기팀',
		description: '지역의 이야기를 담은 브랜드를 제안해요. 접수가 시작되면 팀원을 모집해요.',
		required: '로고와 활용 예시를 포함한 디자인 제안서', reward: '수상작 전시'
	},
	{
		id: 'contest-startup', source: 'contest', owner: 3, filter: '마감', opens: -32, closes: -2,
		title: '대학생 창업 아이디어 경진대회', host: '창업지원센터', category: '창업', audience: '대학생',
		context: '재학생 · 팀 참가', team: '새싹 창업팀',
		description: '기숙사 생활용품을 다음 입사자에게 연결하는 서비스를 제안했어요.',
		required: '사업 계획서와 발표 자료', reward: '창업 공간 지원'
	},
	{
		id: 'contest-check', source: 'contest', owner: 1, filter: '확인 필요', opens: null, closes: null,
		title: '지역 상생 프로젝트 공모전', host: '사회공헌센터', category: '기획', audience: '누구나',
		context: '전국 · 팀 참가', team: '지역 상생팀',
		description: '지역 상점과 학생이 함께할 수 있는 프로젝트를 기획해요.',
		required: '활동 계획서 1부', reward: '선정 팀 활동비 지원'
	}
];
