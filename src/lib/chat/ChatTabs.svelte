<script lang="ts">
	let { label, tabs, active }: {
		label: string;
		tabs: { name: string; href: string }[];
		active: number;
	} = $props();
</script>

<nav aria-label={label} style:--count={tabs.length} style:--index={active}>
	{#each tabs as tab, index}
		<a href={tab.href} aria-current={index === active ? 'page' : undefined}>{tab.name}</a>
	{/each}
</nav>

<style>
	nav {
		position: sticky;
		top: 0;
		z-index: 2;
		background: var(--color-brand-surface);
		display: flex;
		align-items: stretch;
		flex: none;
	}
	a {
		flex: 1;
		min-height: var(--tab-height, 48px);
		display: grid;
		place-items: center;
		color: var(--color-brand-muted);
		font-size: var(--tab-label, 14px);
		font-weight: 500;
		white-space: nowrap;
	}
	a[aria-current] {
		color: var(--color-brand);
		font-weight: 650;
	}
	nav::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 0;
		width: calc(100% / var(--count));
		height: 2px;
		background: var(--color-brand);
		transform: translateX(calc(var(--index) * 100%));
		transition: transform 240ms ease;
	}
	@media (prefers-reduced-motion: reduce) {
		nav::after { transition: none; }
	}
</style>
