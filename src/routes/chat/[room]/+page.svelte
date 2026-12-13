<script lang="ts">
	import ChatThread from '$lib/chat/ChatThread.svelte';
	import type { PageData } from './$types';
	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>{data.room.name} · 채팅 | 골라바유</title></svelte:head>
{#key data.room.id + ':' + data.user}<ChatThread {data} />{/key}
