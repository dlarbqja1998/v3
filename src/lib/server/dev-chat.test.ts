import { describe, expect, it, vi } from 'vitest';
import { chatDemo, demoUser } from './chat/demo';
import { developmentChat, developmentSocket } from './dev-chat';

const origin = 'https://dev.golabau.com';
const room = '44444444-aaaa-4444-8888-111111111111';
const backend = developmentChat('postgres://golabau_dev_app:demo@example.com/golabau_dev', async () => true);
const platform = { env: { TEAM_CHAT: backend } };

function upgrade(headers: Record<string, string> = {}, id = room) {
	return new Request(origin + '/chat/socket/' + id, { headers: {
		Origin: origin, Cookie: 'chat_demo_user=1', Upgrade: 'websocket',
		'Sec-WebSocket-Protocol': 'golabau-chat', ...headers
	} });
}

describe('팀 서버 채팅 격리', () => {
	it('개발 서버 주소와 인증 후 주입한 테스트 저장소가 모두 있어야 한다', () => {
		expect(chatDemo({ url: new URL(origin), platform })).toBe(backend);
		expect(chatDemo({ url: new URL(origin), platform: undefined })).toBeNull();
		for (const host of ['https://golabau.com', 'http://dev.golabau.com', 'https://dev.golabau.com.example.org']) {
			expect(chatDemo({ url: new URL(host), platform })).toBeNull();
		}
		expect(() => developmentChat('postgres://golabau_dev_app@example.com/other', vi.fn())).toThrow();
		expect(() => developmentChat('postgres://member@example.com/golabau_dev', vi.fn())).toThrow();
	});
	it('세 테스트 계정만 선택할 수 있다', () => {
		for (const cookie of [undefined, '1.0', '4', '-1', '01', '1e0']) {
			expect(demoUser({ get: () => cookie })).toBe(0);
		}
		for (const id of ['1', '2', '3']) expect(demoUser({ get: () => id })).toBe(Number(id));
	});
	it('접속한 계정으로 방 참여를 확인한 뒤 해당 방에만 연결한다', async () => {
		const connected = new Response(null);
		const open = vi.fn(async () => connected);
		const verify = vi.fn(async (request: Request) => {
			expect(request.url).toBe(origin + '/chat/' + room + '/messages?connect');
			expect(request.headers.get('cookie')).toBe('chat_demo_user=1');
			expect(request.headers.get('upgrade')).toBeNull();
			return new Response(null, { status: 204 });
		});
		expect(await developmentSocket(upgrade(), verify, open)).toBe(connected);
		expect(open).toHaveBeenCalledWith(room);
	});
	it('외부 출처, 잘못된 방, 잘못된 프로토콜, 미가입 계정은 연결하지 않는다', async () => {
		const open = vi.fn();
		const verify = vi.fn(async () => new Response(null, { status: 404 }));
		for (const request of [
			upgrade({ Origin: 'https://example.org' }), upgrade({ Upgrade: 'other' }),
			upgrade({ 'Sec-WebSocket-Protocol': 'other' }), upgrade({}, 'no-room'), upgrade()
		]) expect((await developmentSocket(request, verify, open)).status).toBeGreaterThanOrEqual(400);
		expect(verify).toHaveBeenCalledTimes(1);
		expect(open).not.toHaveBeenCalled();
	});
});
