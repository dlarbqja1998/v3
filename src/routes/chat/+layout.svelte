<script lang="ts">
	let { children } = $props();
</script>

<main class="chat-frame ph-no-capture" data-sveltekit-preload-data="off">
	{@render children()}
</main>

<style>
	.chat-frame {
		width: min(100%, 460px);
		height: 100vh;
		height: 100dvh;
		background: white;
		margin: auto;
		display: flex;
		flex-direction: column;
		min-height: 0;
		color: var(--color-brand-text);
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
	.chat-frame :global(:is(a, button):focus-visible) {
		outline: 2px solid var(--color-brand);
		outline-offset: -2px;
	}
	.chat-frame :global(button:enabled) {
		cursor: pointer;
	}
	@media (min-width: 768px) {
		.chat-frame {
			margin: 24px auto;
			height: min(860px, calc(100dvh - 48px));
			border: 1px solid var(--color-brand-border);
			border-radius: 24px;
			overflow: hidden;
		}
	}
</style>
