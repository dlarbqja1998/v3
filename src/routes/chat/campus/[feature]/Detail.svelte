<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { tick, type Snippet } from 'svelte';
	import type { SubmitFunction } from '@sveltejs/kit';
	import { prototypeNames, type CommunityPost } from '$lib/domain/community-prototype';
	import { activityFor, statusText, type CampusLink } from '$lib/domain/community-browse';
	import PostInfo from './PostInfo.svelte';
	import type { PageProps } from './$types';

	let { data, post, form, listUrl, accountHref, account, href }: Pick<PageProps, 'data' | 'form'> & {
		post: CommunityPost; listUrl: string; accountHref: string; account: Snippet; href: CampusLink;
	} = $props();
	const activity = $derived(activityFor(post, data.user, data.requests));
	const taken = $derived(data.taken.includes(post.id));
	const closed = $derived(post.source === 'contest' && post.filter !== '접수 중');
	const waiting = $derived(activity.mine?.status === 'pending');
	const deciding = $derived(activity.own && post.source !== 'instating' && !closed && !(post.source === 'roommate' && activity.room));
	const action = $derived('?/act&' + href({ post: post.id }).split('?')[1]);
	const owner = $derived(prototypeNames[post.owner - 1]);
	const peer = $derived(activity.peer ? prototypeNames[activity.peer - 1] : '');
	let busy = $state(false);
	let confirmDecline = $state(0);
	let scroll: HTMLDivElement;

	async function refresh() {
		busy = true;
		try { await invalidate('campus:matches'); }
		finally { busy = false; }
	}

	const submit: SubmitFunction = ({ cancel }) => {
		if (busy) return cancel();
		busy = true;
		return async ({ result, update }) => {
			try {
				await update();
				if (result.type === 'failure' && result.status === 409) await invalidate('campus:matches');
				confirmDecline = 0;
				await tick();
				if (scroll && (activity.room || waiting || result.type === 'failure')) scroll.scrollTop = 0;
			} finally {
				busy = false;
			}
		};
	};
</script>

<div class="chat-scroll" bind:this={scroll}>
	{#if form?.message && !taken}<p class="notice" role="alert">{form.message}</p>{/if}
	{#if activity.room}
		<div class="result" role="status">
			<p class="eyebrow">매칭 완료</p>
			<h2>{post.source === 'contest' ? post.team + '에서 함께해요' : peer + ' 님과 매칭됐어요'}</h2>
			<p class="subtle">{post.source === 'contest' ? '팀 채팅방에서 첫 인사를 나눠 보세요.' : '채팅방에서 편하게 인사를 나눠 보세요.'}</p>
		</div>
	{:else if waiting}
		<div class="result" role="status">
			<p class="eyebrow">수락 대기</p>
			<h2>{owner} 님에게 신청을 보냈어요</h2>
			<p class="subtle">수락하면 채팅방이 열려요. 아래에서 {owner} 계정으로 바꿔 직접 수락해 볼 수 있어요.</p>
			<button type="button" disabled={busy} onclick={refresh}>새로고침</button>
		</div>
	{:else if activity.mine?.status === 'declined'}
		<div class="result" role="status">
			<h2>이번 신청이 종료됐어요</h2>
			<p class="subtle">다른 모집 글도 둘러보세요.</p>
		</div>
	{/if}
	{#if deciding}
		<section class="requests">
			<div class="line">
				<h2>받은 신청{activity.pending ? ' ' + activity.pending + '건' : ''}</h2>
				<button type="button" disabled={busy} onclick={refresh}>새로고침</button>
			</div>
			{#each activity.entries as entry (entry.applicant)}
				{@const name = prototypeNames[entry.applicant - 1]}
				{@const profile = data.posts.find(item => item.owner === entry.applicant && item.source === 'roommate')}
				<div class="applicant">
					<div class="line">
						<strong>{name}</strong>
						{#if entry.status === 'pending'}
							<form method="POST" {action} use:enhance={submit}>
								<input type="hidden" name="post" value={post.id} />
								<input type="hidden" name="applicant" value={entry.applicant} />
								{#if confirmDecline === entry.applicant}
									<button type="button" disabled={busy} onclick={() => (confirmDecline = 0)}>취소</button>
									<button class="decision" disabled={busy} name="intent" value="decline">거절 확정</button>
								{:else}
									<button type="button" disabled={busy} onclick={() => (confirmDecline = entry.applicant)}>거절</button>
									<button class="decision" disabled={busy} name="intent" value="accept">수락</button>
								{/if}
							</form>
						{:else}
							<span class="eyebrow">{statusText[entry.status]}</span>
						{/if}
					</div>
					{#if profile && profile.source === 'roommate' && entry.status === 'pending'}
						<p class="subtle">{profile.context} · {profile.smoke} · {profile.sleep} 취침</p>
						<p>{profile.description}</p>
					{/if}
				</div>
			{:else}
				<p class="subtle">아직 받은 신청이 없어요.</p>
			{/each}
			{#if post.source === 'roommate' && activity.pending > 1}
				<p class="subtle">한 명을 수락하면 다른 신청은 자동으로 종료돼요.</p>
			{/if}
		</section>
	{/if}
	<PostInfo {post} today={data.today} own={activity.own} {taken} matched={!!activity.room} />
</div>

<footer class="action-bar">
	{@render account()}
	{#if activity.room}
		<a class="primary" href={'/chat/' + activity.room}>{post.source === 'contest' ? '팀 채팅방 열기' : '대화 시작'}</a>
	{:else if deciding && activity.pending}
		<p class="subtle">신청을 수락하면 {post.source === 'contest' ? '팀 채팅방에 합류해요.' : '둘만의 채팅방이 열려요.'}</p>
	{:else if waiting}
		<a class="primary" href={href({ tab: 'mine', post: null })}>내 신청 현황</a>
	{:else if activity.own || activity.mine || taken || closed}
		<a class="primary" href={listUrl}>{taken && !activity.own && post.source === 'instating' ? '다른 포스트잇 보기' : '목록으로 돌아가기'}</a>
	{:else if !data.demo}
		<span class="subtle">채팅 테스트 서버에서 매칭할 수 있어요.</span>
	{:else if !data.user}
		<a class="primary" href={accountHref}>테스트 계정 선택</a>
	{:else}
		<form class="respond" method="POST" {action} use:enhance={submit}>
			<input type="hidden" name="post" value={post.id} />
			<button class="primary" disabled={busy} name="intent" value={post.source === 'instating' ? 'take' : 'apply'}>
				{busy ? '처리 중' : post.source === 'instating' ? '무료로 떼어가기' : post.source === 'contest' ? '팀 합류 신청' : '룸메이트 신청'}
			</button>
		</form>
	{/if}
</footer>

<style>
	.respond { flex: 1; display: flex; }
	.result, .requests { border-bottom: 1px solid var(--color-brand-section-border); padding: 18px 0 20px; }
	.result h2 { font-size: 18px; font-weight: 700; margin: 4px 0; }
	.result button, .requests button { min-height: 44px; padding-inline: 8px; color: var(--color-brand-muted); }
	.result button { color: var(--color-brand); padding-left: 0; }
	.line { display: flex; align-items: center; justify-content: space-between; min-height: 44px; }
	.requests { padding-top: 8px; }
	.requests h2 { font-size: 16px; font-weight: 700; }
	.applicant { border-top: 1px solid var(--color-brand-border); padding: 4px 0 6px; }
	.applicant strong { font-size: 15px; }
	.applicant p + p { margin-top: 4px; }
	.applicant button { min-width: 48px; }
	.requests button.decision {
		color: white;
		background: var(--color-brand);
		border-block: 5px solid transparent;
		background-clip: padding-box;
		border-radius: 14px;
		font-weight: 700;
		padding-inline: 16px;
	}
	.notice { color: var(--color-brand); font-weight: 700; }
	.notice { padding-top: 12px; }
</style>
