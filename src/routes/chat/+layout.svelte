<script lang="ts">
	let { children } = $props();
</script>

<main class="chat-frame ph-no-capture" data-sveltekit-preload-data="off">
	{@render children()}
</main>

<style>
	.chat-frame {
		/* Figma 생활 기능 시안의 색상은 매칭과 채팅 화면에만 적용한다. */
		--color-brand: #8a1538;
		--color-brand-text: #19181a;
		--color-brand-muted: #6c6a70;
		--color-brand-border: #e7e5e7;
		--color-brand-map: #f0efec;
		--color-brand-marker: #a2294b;
		--paper-blue: #3168b0;
		--message-mine: #f7eff2;
		width: min(100%, 430px);
		height: 100vh;
		height: 100dvh;
		background: white;
		margin: auto;
		display: flex;
		flex-direction: column;
		min-height: 0;
		color: var(--color-brand-text);
		font-size: 13px;
		line-height: 20px;
		-webkit-tap-highlight-color: transparent;
	}
	.chat-frame :global(.chat-header) {
		display: grid;
		grid-template-columns: var(--header-side, 50px) minmax(0, 1fr) var(--header-side, 50px);
		align-items: center;
		flex: none;
		padding-top: env(safe-area-inset-top);
		min-height: calc(50px + env(safe-area-inset-top));
		text-align: center;
	}
	.chat-frame :global(.chat-header h1) {
		font-size: 18px;
		line-height: 1.25;
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.chat-frame :global(.chat-header a),
	.chat-frame :global(.chat-header button) {
		display: grid;
		place-items: center;
		min-height: 44px;
		font-size: 13px;
		color: var(--color-brand-text);
	}
	.chat-frame :global(.chat-scroll) {
		overflow: auto;
		overscroll-behavior: contain;
		min-height: 0;
		flex: 1;
		padding: 0 20px calc(24px + env(safe-area-inset-bottom));
	}
	.chat-frame :global(:is(a, button, summary):focus-visible) {
		outline: 2px solid var(--color-brand);
		outline-offset: -2px;
	}
	.chat-frame :global(button:enabled) {
		cursor: pointer;
	}
	.chat-frame :global(:is(a, button):active:not(:disabled)) {
		opacity: .72;
	}
	@media (min-width: 768px) and (min-height: 521px) {
		.chat-frame {
			margin: 24px auto;
			height: min(860px, calc(100dvh - 48px));
			border: 1px solid var(--color-brand-border);
			border-radius: 24px;
			overflow: hidden;
			box-shadow: 0 24px 60px rgba(103, 16, 43, .18);
		}
	}
</style>
