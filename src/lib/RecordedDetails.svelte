<script lang="ts">
  import HighlightedText from './HighlightedText.svelte';
  let { title, value, quotes = [] }: { title: string; value: unknown; quotes?: string[] } = $props();
  let open = $state(false);
</script>

<details class="recorded-details" bind:open>
  <summary>{title}</summary>
  {#if open}
    <pre><HighlightedText text={typeof value === 'string' ? value : JSON.stringify(value, null, 2)} quotes={quotes.flatMap((q) => [q, JSON.stringify(q).slice(1, -1)])} /></pre>
  {/if}
</details>

<style>
  details { margin: 8px 0; min-width: 0; font: 12px/1.5 var(--font-sans, sans-serif); }
  summary { cursor: pointer; color: var(--text-muted); }
  pre { max-height: 65vh; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; background: var(--surface-sunk); padding: 12px; border: 1px solid var(--border); }
</style>
