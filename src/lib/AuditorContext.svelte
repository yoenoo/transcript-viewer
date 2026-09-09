<script lang="ts">
  import type { AssistantEvent, TranscriptData } from './types';
  import RecordedDetails from './RecordedDetails.svelte';
  let { event, transcript }: { event: AssistantEvent; transcript: TranscriptData } = $props();
  let open = $state(false);
  const byId = $derived(new Map(transcript.events.map((e) => [e.id, e])));
</script>

<details bind:open>
  <summary>Exported auditor context · {event.auditor_context?.length ?? 0} messages</summary>
  {#if open}
    <p>These are the exporter's context references and previews. They do not establish a complete model request.</p>
    {#each event.auditor_context || [] as message, i (i)}
      {@const linked = message.event_id ? byId.get(message.event_id) : undefined}
      <div class="context-message">
        <b>{i + 1}. {message.role}</b>
        {#if linked}
          <RecordedDetails title={`Referenced message ${linked.id} · all fields`} value={linked} />
        {:else if message.role === 'system' && message.preview === transcript.auditor_system_prompt?.slice(0, message.preview.length) && message.length === transcript.auditor_system_prompt.length}
          <RecordedDetails title="Referenced auditor system prompt" value={transcript.auditor_system_prompt} />
        {:else}
          <p class="notice">No matching recorded message. {message.content ? 'Exported content follows.' : `Only a preview is available (${message.preview.length} of ${message.length} characters).`}</p>
        {/if}
        <pre>{message.content ?? message.preview}</pre>
        {#if message.tool_calls?.length}<RecordedDetails title="Context tool calls" value={message.tool_calls} />{/if}
      </div>
    {/each}
  {/if}
</details>

<style>
  details { margin-top: 12px; font: 12px/1.5 var(--font-sans, sans-serif); }
  summary { cursor: pointer; }
  p { color: var(--text-muted); }
  .context-message { border-top: 1px solid var(--border); padding: 8px 0; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 35vh; overflow: auto; }
  .notice { color: var(--warn-ink); }
</style>
