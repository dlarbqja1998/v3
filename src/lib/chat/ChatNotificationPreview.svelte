<script lang="ts">
	let { roomId }: { roomId: string } = $props();
	let notice = $state('');
	let busy = $state(false);

	async function showPreview() {
		if (busy) return;
		if (!('serviceWorker' in navigator) || !('Notification' in window) || !window.isSecureContext) {
			notice = '이 브라우저에서는 알림을 표시할 수 없어요.';
			return;
		}
		busy = true;
		try {
			const permission = await Notification.requestPermission();
			if (permission !== 'granted') {
				notice = '브라우저의 알림 권한을 허용해 주세요.';
				return;
			}
			await navigator.serviceWorker.register('/chat-notifications-sw.js', { scope: '/chat/' });
			const registration = await navigator.serviceWorker.ready;
			await registration.showNotification('골라바유 채팅 테스트', {
				body: '눌러서 이 대화방을 열어 보세요.',
				icon: '/icon.png',
				tag: 'chat-test-' + roomId,
				data: { roomId }
			});
			notice = '테스트 알림을 표시했어요.';
		} catch {
			notice = '테스트 알림을 표시하지 못했어요. 브라우저 설정을 확인해 주세요.';
		} finally {
			busy = false;
		}
	}
</script>

<button type="button" onclick={showPreview} disabled={busy}>테스트 알림 띄우기</button>
{#if notice}<span role="status">{notice}</span>{/if}

<style>
	button {
		min-height: 44px;
	}
	span {
		color: var(--color-brand-muted);
		font-size: 13px;
	}
</style>
