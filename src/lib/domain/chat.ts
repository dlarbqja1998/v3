export const chatSources = {
	roommate: '기숙사 룸메이트',
	contest: '공모전 팀',
	instating: '인스타팅'
} as const;

export type ChatSource = keyof typeof chatSources;
export type ChatRoom = {
	id: string;
	source: ChatSource;
	title: string;
	name: string;
	group: boolean;
	blocked: boolean;
	blockedByMe: boolean;
	unread: boolean;
	lastBody: string | null;
	lastAt: string | null;
	prototypeId: string | null;
};
export type ChatMessage = {
	sequence: number;
	senderId: number | null;
	name: string;
	body: string;
	sentAt: string;
};
export const CHAT_PAGE_SIZE = 30;
export const CHAT_BODY_LIMIT = 1000;
export const isChatId = (value: unknown): value is string =>
	typeof value === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
