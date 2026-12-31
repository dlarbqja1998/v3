<script lang="ts">
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import ChatTabs from '$lib/chat/ChatTabs.svelte';
	import { contestStates, prototypeNames, type CommunityPost } from '$lib/domain/community-prototype';
	import { activityFor, browseState, compareRoommate, deadline, genders, habits, visiblePosts, type CampusLink } from '$lib/domain/community-browse';
	import NoteCard from './NoteCard.svelte';
	import Activity from './Activity.svelte';
	import type { PageData } from './$types';

	let { data, state, href, browseUrl }: {
		data: PageData;
		state: ReturnType<typeof browseState>;
		href: CampusLink;
		browseUrl: string;
	} = $props();
	const source = $derived(data.feature.id);
	const items = $derived(visiblePosts(data.posts, state, data.taken, data.user));
	const openFilter = $derived(href({ panel: 'filter' }));
	const required = $derived(habits.filter(h => state.required.includes(h.key)));
	const changed = $derived(state.filter || state.category || state.audience || state.size || state.mbti || state.recommend);
	const reset = $derived(href({ filter: source === 'contest' ? state.filter : null, size: null, category: null, audience: null, mbti: null, tab: null }));
	const detail = (post: CommunityPost) => href({ post: post.id });
</script>

{#if source === 'instating'}
	{#if !state.mine}
		<div class="round">
			<h2>겨울 인스타팅</h2>
			<p class="eyebrow">진행 중 · 이번 회차 무료</p>
			<p class="subtle">마음에 드는 소개를 한 장 떼어 가세요.</p>
		</div>
	{/if}
	<ChatTabs label="인스타팅 보기" active={state.mine ? 1 : 0} tabs={[
		{ name: '포스트잇 보기', href: browseUrl }, { name: '내 현황', href: href({ tab: 'mine' }) }
	]} />
{:else if !state.mine && source === 'contest'}
	<ChatTabs label="접수 상태" active={contestStates.findIndex(s => s === state.filter)}
		tabs={contestStates.map(name => ({ name, href: href({ filter: name }) }))} />
{:else if !state.mine}
	<ChatTabs label="룸메이트 찾기" active={state.recommend ? 1 : 0} tabs={[
		{ name: '전체 글', href: browseUrl }, { name: '조건 추천', href: href({ tab: 'recommend' }) }
	]} />
{/if}

{#if state.mine}
	<Activity {data} {href} {browseUrl} />
{:else}
	{#if source === 'contest'}
		<nav class="pills contest" aria-label="공모전 필터">
			<a href={openFilter} class:selected={state.category}><span>분야 · {state.category || '전체'} <AppIcon name="chevron" class="-rotate-90" size={20} /></span></a>
			<a href={openFilter} class:selected={state.audience}><span>대상 · {state.audience || '전체'} <AppIcon name="chevron" class="-rotate-90" size={20} /></span></a>
		</nav>
		<div class="count">
			<h2 aria-live="polite">{state.category || state.audience ? '검색 결과' : state.filter} {items.length}건</h2>
			{#if items.length > 1}<small>마감일 가까운 순</small>{/if}
		</div>
	{:else if source === 'instating'}
		<nav class="pills gender" aria-label="포스트잇 필터">
			<a class:selected={!state.filter && !state.mbti} href={reset}><span>전체</span></a>
			{#each genders as gender}
				<a class:selected={state.filter === gender} href={href({ filter: state.filter === gender ? null : gender })}>
					<span>{gender}</span>
				</a>
			{/each}
			<a class:selected={state.mbti} href={openFilter} aria-label="MBTI 필터"><span>{state.mbti || 'MBTI'}<AppIcon name="chevron" size={20} class="-rotate-90" /></span></a>
		</nav>
	{:else}
		<div class="intro">
			<p class="eyebrow">{state.recommend ? '내 조건 기준' : state.filter ? '생활관 필터' : '생활관 배정 전에도 모집 가능'}</p>
			<h2>{state.recommend ? '꼭 필요한 조건부터 맞춰요' : state.filter ? state.filter + ' 룸메이트 찾기' : '같이 지낼 룸메이트 찾기'}</h2>
			<p class="subtle">{state.recommend ? '필수 조건 ' + required.length + '개를 만족하는 글이 ' + items.length + '개예요.' : '희망 생활관과 생활 습관을 비교해 보세요.'}</p>
		</div>
		<nav class="pills dorm" aria-label="룸메이트 필터">
			<a class="selected" href={openFilter}><span>{state.filter || '전체 생활관'}<AppIcon name="chevron" size={20} class="-rotate-90" /></span></a>
			<a href={openFilter} class:selected={state.size}><span>{state.size || '인실 전체'}<AppIcon name="chevron" size={20} class="-rotate-90" /></span></a>
			{#if state.recommend}
				<a class="edit" href={openFilter}>조건 수정</a>
			{:else if state.filter || state.size}
				<a href={reset} class="edit">초기화</a>
			{:else}
				<small>모집 중 우선</small>
			{/if}
		</nav>
		{#if state.recommend}
			<p class="eyebrow required">{required.map(h => h.value).join(' · ') || '모든 조건을 선호로 비교해요.'}</p>
		{/if}
	{/if}

	<div class:notes={source === 'instating' && items.length > 0}>
		{#each items as item (item.id)}
			{@const activity = activityFor(item, data.user, data.requests)}
			{#if item.source === 'instating'}
				<a href={detail(item)}><NoteCard note={item} /></a>
			{:else if item.source === 'contest'}
				<a class="entry" href={detail(item)}>
					<div class="line">
						<span>{item.filter}{activity.label && item.filter === '접수 중' ? ' · ' + activity.label : ''}</span>
						<span>{deadline(item, data.today)}</span>
					</div>
					<h3>{item.title}</h3>
					<p class="subtle">{item.host} · {item.category}</p>
					<p>{item.audience} · {item.context}</p>
				</a>
			{:else}
				{@const fit = compareRoommate(item, state.required)}
				<a class="entry profile" href={detail(item)}>
					<div class="line">
						{#if state.recommend}
							<span>필수 {required.length}개 일치 · 선호 {fit.matched.length}개 일치</span>
						{:else}
							<span>{data.taken.includes(item.id) ? '모집 완료' : '모집 중'} · 배정 전</span>
						{/if}
						{#if activity.label}<span>{activity.label}</span>{/if}
					</div>
					<h3>{prototypeNames[item.owner - 1]} · {item.context}</h3>
					{#if state.recommend}
						<p>{fit.matched.length ? '잘 맞아요 · ' + fit.matched.map(h => h.label + ' ' + h.value).join(' · ') : item.title}</p>
						<p class="subtle">{fit.different.length ? '다른 점 · ' + fit.different.map(h => h.label + ' ' + item[h.key]).join(' · ') : '모든 생활 조건이 맞아요.'}</p>
					{:else}
						<p>{item.smoke} · {item.sleep} 취침 · {item.clean} 청소</p>
						<p class="subtle">{item.gender} · {item.year}학번 · {item.calls}</p>
					{/if}
				</a>
			{/if}
		{:else}
			<div class="empty" role="status">
				<h2>{source === 'contest' ? '조건에 맞는 공모전이 없어요' : source === 'roommate' ? '맞는 룸메이트 글이 없어요' : '남은 포스트잇이 없어요'}</h2>
				{#if changed}
					<p class="subtle">다른 조건으로 다시 찾아보세요.</p>
					<a href={reset}>{state.recommend ? '전체 글 보기' : '필터 초기화'}</a>
				{:else if source === 'instating'}
				<a href={href({ tab: 'mine' })}>내 포스트잇 확인하기</a>
				{/if}
			</div>
		{/each}
	</div>
	{#if items.length}
		<p class="caption">{source === 'contest' ? '테스트용 예시 공고예요. 일정은 오늘을 기준으로 표시해요.'
			: source === 'roommate' ? '테스트용 예시 프로필이에요. 수락하면 둘만의 채팅방이 열려요.'
			: '예시 포스트잇이에요. 한 장은 한 사람만 가져갈 수 있어요.'}</p>
	{/if}
{/if}

<style>
	h2 { font-size: 16px; line-height: 1.45; font-weight: 700; }
	small, .caption { color: var(--color-brand-muted); font-size: 12px; }
	.round { padding: 12px 0 14px; }
	.round p { margin-top: 3px; }
	.intro { padding: 20px 0 18px; }
	.intro h2 { margin: 8px 0 5px; font-size: 18px; }
	.pills { display: flex; align-items: center; gap: 8px; }
	.pills a { display: flex; align-items: center; min-height: 46px; justify-content: center; font-weight: 500; }
	.pills span {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 36px;
		width: 100%;
		padding: 0 14px;
		border-radius: 24px;
		white-space: nowrap;
	}
	.pills .selected span { background: var(--color-brand); color: white; font-weight: 600; }
	.contest { padding: 6px 0; }
	.contest a, .gender a { flex: 1; }
	.gender a:last-child { flex: 1.2; }
	.gender span { padding-inline: 6px; }
	.dorm small, .edit { margin-left: auto; }
	.edit { color: var(--color-brand); min-width: 48px; }
	.required { padding: 8px 0 4px; }
	.count, .line { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
	.count { margin: 14px 0 2px; }
	.entry {
		display: block;
		padding: 24px 0;
		border-bottom: 1px solid var(--color-brand-border);
	}
	.line { color: var(--color-brand); font-size: 12px; font-weight: 500; }
	h3 { margin: 8px 0 6px; font-size: 16px; font-weight: 700; line-height: 1.4; text-wrap: balance; }
	.entry p + p { margin-top: 6px; }
	.entry .subtle { font-size: 12px; }
	.profile { padding: 20px 0 24px; }
	.notes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 12px; margin-top: 14px; }
	.notes a { display: grid; }
	.caption { margin-top: 20px; line-height: 1.6; }
	.empty { padding-top: 16vh; text-align: center; }
	.empty p { margin-top: 8px; }
	.empty a { display: inline-grid; min-height: 44px; place-items: center; color: var(--color-brand); font-weight: 700; margin-top: 12px; }
	@media (max-width: 359px) {
		.pills { gap: 4px; }
		.pills span { padding-inline: 8px; }
		.gender span { padding-inline: 2px; }
		.notes { column-gap: 10px; }
	}
</style>
