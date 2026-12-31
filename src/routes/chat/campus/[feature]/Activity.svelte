<script lang="ts">
	import { invalidate } from '$app/navigation';
	import AppIcon from '$lib/icon/AppIcon.svelte';
	import { prototypeNames, type CommunityPost } from '$lib/domain/community-prototype';
	import { activityFor, type CampusLink } from '$lib/domain/community-browse';
	import NoteCard from './NoteCard.svelte';
	import type { PageData } from './$types';

	let { data, href, browseUrl }: {
		data: PageData;
		href: CampusLink;
		browseUrl: string;
	} = $props();
	const source = $derived(data.feature.id);
	const mine = $derived(data.posts.filter(item => item.owner === data.user && (item.source !== 'contest' || item.filter === '접수 중')));
	const sent = $derived(data.posts.filter(item => data.requests.some(r => r.post_id === item.id && r.applicant === data.user)));
	const received = $derived(mine.filter(item => data.requests.some(r => r.post_id === item.id)));
	let busy = $state(false);
	async function refresh() {
		busy = true;
		try { await invalidate('campus:matches'); }
		finally { busy = false; }
	}
</script>

{#snippet row(post: CommunityPost)}
	{@const activity = activityFor(post, data.user, data.requests)}
	<a class="row" href={href({ post: post.id })}>
		<div>
			<strong>{post.source === 'contest' ? post.team : post.source === 'roommate' ? prototypeNames[post.owner - 1] + ' · ' + post.context : post.filter}</strong>
			<p class="subtle">{post.title}</p>
		</div>
		<span class:complete={activity.room || activity.pending}>
			{activity.own && !activity.pending && !activity.room ? (activity.entries.length ? '신청 종료' : '모집 중') : activity.label}
			<AppIcon name="chevron" size={20} class="rotate-180" />
		</span>
	</a>
{/snippet}

{#if data.user}
	<div class="heading">
		<h2>{prototypeNames[data.user - 1]}의 {source === 'instating' ? '포스트잇' : '신청 현황'}</h2>
		<button type="button" disabled={busy} onclick={refresh}>{busy ? '확인 중' : '새로고침'}</button>
	</div>
	{#if source === 'instating'}
		<section>
			<h3>내가 올린 포스트잇</h3>
			<div class="mine" class:multiple={mine.length > 1}>
				{#each mine as item (item.id)}
					{#if item.source === 'instating'}
						{@const activity = activityFor(item, data.user, data.requests)}
						<a class="own-note" href={href({ post: item.id })}>
							<NoteCard note={item} />
							<span class:complete={activity.room}>{activity.room ? '매칭 완료 · 대화 보기' : '공개 중'}</span>
						</a>
					{/if}
				{/each}
			</div>
		</section>
		<section>
			<h3>내가 가져간 포스트잇</h3>
			{#each sent as item (item.id)}
				{@render row(item)}
			{:else}
				<p class="subtle empty">아직 가져간 포스트잇이 없어요.</p>
			{/each}
		</section>
	{:else}
		<section>
			<h3>받은 신청</h3>
			{#each received as item (item.id)}
				{@render row(item)}
			{:else}
				<p class="subtle empty">아직 받은 신청이 없어요.</p>
			{/each}
		</section>
		<section>
			<h3>보낸 신청</h3>
			{#each sent as item (item.id)}
				{@render row(item)}
			{:else}
				<p class="subtle empty">보낸 신청이 없어요. <a href={browseUrl}>모집 글 보기</a></p>
			{/each}
		</section>
		{#if mine.some(p => !received.includes(p))}
			<section>
				<h3>{source === 'contest' ? '모집 중인 내 팀' : '내 모집 글'}</h3>
				{#each mine.filter(p => !received.includes(p)) as item (item.id)}{@render row(item)}{/each}
			</section>
		{/if}
	{/if}
{:else}
	<p class="subtle empty">테스트 계정을 선택하면 내 현황을 볼 수 있어요.</p>
{/if}

<style>
	.heading, .row, .row span { display: flex; align-items: center; justify-content: space-between; }
	.heading { margin: 12px 0 16px; }
	h2 { font-weight: 700; font-size: 16px; }
	button { color: var(--color-brand-muted); min-height: 44px; padding-left: 8px; }
	h3 { font-size: 15px; font-weight: 700; margin-bottom: 4px; }
	section + section { padding-top: 24px; margin-top: 24px; border-top: 1px solid var(--color-brand-border); }
	.row { gap: 12px; padding: 14px 0; min-height: 56px; }
	.row + .row { border-top: 1px solid var(--color-brand-border); }
	.row strong { font-size: 14px; }
	.row p { margin-top: 4px; }
	span { color: var(--color-brand-muted); white-space: nowrap; }
	.complete, .empty a { color: var(--color-brand); font-weight: 700; }
	.empty { padding: 12px 0; }
	.empty a { display: inline-grid; min-height: 44px; align-items: center; }
	.mine { display: grid; gap: 26px 12px; margin-top: 26px; }
	.multiple { grid-template-columns: repeat(2, minmax(0, 1fr)); }
	.own-note { display: grid; grid-template-rows: 1fr auto; row-gap: 8px; }
	.own-note span { font-size: 12px; white-space: normal; }
</style>
