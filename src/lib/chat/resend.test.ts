import { afterEach, expect, it, vi } from 'vitest';
import { deliverMessage } from './resend';

const { remove } = vi.hoisted(() => ({ remove: vi.fn() }));
vi.mock('./composer-store', () => ({ roomComposer: () => ({ remove }) }));
afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});
const item = { id: '74230efc-2b46-4839-af39-dc005df91715', body: '반가워요', createdAt: 1 };

it('서버 응답을 받지 못하면 대기 항목을 남기고 같은 계정·전송 번호로 재시도한다', async () => {
	const send = vi
		.fn()
		.mockRejectedValueOnce(new TypeError('연결 끊김'))
		.mockResolvedValueOnce(Response.json({ sequence: 5, notified: true }));
	vi.stubGlobal('fetch', send);
	await expect(deliverMessage(7, 'room', false, item)).rejects.toThrow();
	expect(remove).not.toHaveBeenCalled();
	await expect(deliverMessage(7, 'room', false, item)).resolves.toBe(true);
	for (const [, request] of send.mock.calls) {
		expect(JSON.parse(request.body)).toEqual({
			action: 'send',
			expectedUser: 7,
			clientId: item.id,
			body: item.body
		});
	}
	expect(remove).toHaveBeenCalledExactlyOnceWith(item.id);
});
it('로그인 계정이 달라졌거나 저장 확인 번호가 없으면 대기 항목을 삭제하지 않는다', async () => {
	vi.stubGlobal(
		'fetch',
		vi
			.fn()
			.mockResolvedValueOnce(Response.json({ message: '계정 변경' }, { status: 409 }))
			.mockResolvedValueOnce(Response.json({ ok: true }))
	);
	await expect(deliverMessage(7, 'room', false, item)).rejects.toThrow('계정 변경');
	await expect(deliverMessage(7, 'room', false, item)).rejects.toThrow('전송 결과');
	expect(remove).not.toHaveBeenCalled();
});
