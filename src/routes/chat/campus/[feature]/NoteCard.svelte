<script lang="ts">
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import type { Note } from '$lib/domain/community-prototype';

	let { note, expanded = false }: {
		note: Note;
		expanded?: boolean;
	} = $props();
</script>

<div class="paper" class:expanded>
	<span class="clip" class:male={note.gender === '남성'}>
		<AppIcon name={note.gender === '여성' ? 'gender_female' : 'gender_male'} size={expanded ? 24 : 20} label={note.gender} />
	</span>
	<strong>{note.filter}</strong>
	<p>{note.title}</p>
	<span class="preferred">원하는 MBTI<br />{note.preferred.join(' · ') || '상관없어요'}</span>
</div>

<style>
	.paper {
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 194px;
		border: 1px solid var(--color-brand-border);
		border-radius: 2px;
		padding: 36px 16px 14px;
		background: white;
		word-break: keep-all;
		overflow-wrap: anywhere;
	}
	.clip {
		position: absolute;
		left: 13px;
		top: -12px;
		display: grid;
		place-items: center;
		width: 34px;
		height: 45px;
		background: white;
		border: 1px solid currentColor;
		border-radius: 2px;
		color: var(--color-brand-marker);
	}
	.male { color: var(--paper-blue); }
	strong { font-size: 18px; line-height: 22px; font-weight: 700; }
	p { margin: 10px 0 16px; font-size: 13px; line-height: 20px; text-wrap: balance; }
	.expanded p { text-wrap: pretty; }
	.preferred {
		display: block;
		margin-top: auto;
		border-top: 1px solid var(--color-brand-border);
		padding-top: 8px;
		font-size: 12px;
		line-height: 1.25;
		color: var(--color-brand-muted);
	}
	.expanded { min-height: clamp(170px, 26dvh, 220px); }
	@media (max-width: 359px) {
		.paper { padding-inline: 12px; }
	}
	@media (max-height: 520px) {
		.paper:not(.expanded) { min-height: 148px; padding-block: 26px 8px; }
		.paper:not(.expanded) .clip { top: -8px; height: 30px; }
		.paper:not(.expanded) p { margin-block: 4px 7px; }
	}
</style>
