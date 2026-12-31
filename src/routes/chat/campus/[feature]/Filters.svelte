<script lang="ts">
	import { untrack } from 'svelte';
	import { residences } from '$lib/domain/community-prototype';
	import { audiences, browseState, defaultRequired, fields, habits, roomSizes, visiblePosts, type CampusLink } from '$lib/domain/community-browse';
	import type { PageData } from './$types';

	let { data, initial, href }: {
		data: PageData;
		initial: ReturnType<typeof browseState>;
		href: CampusLink;
	} = $props();
	const source = $derived(data.feature.id);
	let draft = $state(untrack(() => ({ ...initial })));
	const mbtis = $derived([...new Set(visiblePosts(data.posts, { ...draft, mbti: '' }, data.taken, data.user)
		.map(p => p.filter))].sort());
	const result = $derived(visiblePosts(data.posts, draft, data.taken, data.user));
	const resultUrl = $derived(href({
		panel: null, category: draft.category, audience: draft.audience,
		filter: draft.filter, size: draft.size, mbti: draft.mbti, required: draft.required.join()
	}));

	function reset() {
		draft = {
			...initial, category: '', audience: '', filter: source === 'contest' ? initial.filter : '',
			size: '', mbti: '', required: defaultRequired
		};
	}
	function changeRequired(key: string, required: boolean) {
		draft.required = draft.required.filter(k => k !== key);
		if (required) draft.required.push(key);
	}
</script>

{#snippet options(label: string, key: 'category' | 'audience' | 'filter' | 'size' | 'mbti', choices: readonly string[])}
	<fieldset>
		<legend>{label}</legend>
		<div class="options">
			{#each ['', ...choices] as value}
				<button type="button" aria-pressed={draft[key] === value} onclick={() => (draft[key] = value)}>
					<span>{value || '전체'}</span>
				</button>
			{/each}
		</div>
	</fieldset>
{/snippet}

<div class="chat-scroll">
	{#if source === 'contest'}
		<h2>원하는 공모전을 찾아보세요</h2>
		<p class="subtle">분야와 참가 대상을 하나씩 선택해 주세요.</p>
		{@render options('분야', 'category', fields)}
		{@render options('참가 대상', 'audience', audiences)}
		<p class="subtle">재학·휴학 여부와 팀 참가 조건은 상세에서 확인해 주세요.</p>
	{:else if source === 'instating'}
		<h2>어떤 MBTI를 찾고 있나요?</h2>
		<p class="subtle">아직 남아 있는 포스트잇에서 골라 보세요.</p>
		{@render options('MBTI', 'mbti', mbtis)}
	{:else}
		<h2>{initial.recommend ? '필수 조건과 선호를 나눠요' : '어느 생활관을 찾나요?'}</h2>
		<p class="subtle">{initial.recommend ? '필수 조건이 맞는 글만 모아 선호가 많이 겹치는 순으로 보여 드려요.' : '배정 전이라면 희망하는 생활관을 선택해 보세요.'}</p>
		{@render options('생활관', 'filter', residences)}
		{@render options('인실', 'size', roomSizes)}
		{#if initial.recommend}
			{#each habits as habit}
				{@const must = draft.required.includes(habit.key)}
				<fieldset class="habit">
					<legend>{habit.label} · {habit.value}</legend>
					<div class="options">
						<button type="button" aria-pressed={must} onclick={() => changeRequired(habit.key, true)}><span>꼭 맞아야 해요</span></button>
						<button type="button" aria-pressed={!must} onclick={() => changeRequired(habit.key, false)}><span>맞으면 좋아요</span></button>
					</div>
				</fieldset>
			{/each}
		{/if}
	{/if}
	{#if !result.length}<p class="no-result" aria-live="polite">조건에 맞는 글이 없어요. 조건을 바꾸거나 초기화해 보세요.</p>{/if}
</div>
<footer class="action-bar">
	<button class="secondary" type="button" onclick={reset}>초기화</button>
	<a class="primary" href={resultUrl} data-sveltekit-replacestate aria-live="polite">{result.length}개 {initial.recommend ? '추천' : '결과'} 보기</a>
</footer>

<style>
	h2 { margin: 24px 0 6px; font-size: 18px; font-weight: 700; }
	fieldset { margin: 28px 0 12px; min-inline-size: 0; }
	fieldset + fieldset { border-top: 1px solid var(--color-brand-border); margin-top: 20px; padding-top: 24px; }
	legend { float: left; width: 100%; font-size: 16px; font-weight: 700; margin-bottom: 10px; }
	.options { clear: both; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 8px; }
	.options button { display: grid; align-items: center; min-height: 46px; font-weight: 500; }
	.options span { display: grid; min-height: 36px; border-radius: 22px; place-items: center; }
	.options button[aria-pressed='true'] span { color: white; background: var(--color-brand); font-weight: 700; }
	.habit { margin-top: 12px; padding-top: 16px; }
	.habit legend { font-size: 15px; margin-bottom: 4px; }
	.habit .options { grid-template-columns: 1fr 1fr; }
	.no-result { color: var(--color-brand); margin-top: 24px; }
</style>
