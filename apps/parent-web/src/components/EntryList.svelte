<script lang="ts">
  import { entryId, type WhitelistEntry } from '@the-parent-app/core/entry';

  let { entries, onremove }: {
    entries: readonly WhitelistEntry[];
    onremove: (id: string) => void;
  } = $props();
</script>

{#if entries.length === 0}
  <div class="empty">
    <p class="lead">The room is quiet. Nothing is allowed yet - and that is the point.</p>
    <p class="hint">Add a channel, a site, or an app above. Only what you let in will ever reach your child.</p>
  </div>
{:else}
  <ul class="grid">
    {#each entries as entry (entryId(entry))}
      <li class="card">
        <div class="card-main">
          <span class="kind">{entry.kind}</span>
          <span class="title">{entry.title}</span>
          <code class="id">{entryId(entry)}</code>
        </div>
        <button class="remove" onclick={() => onremove(entryId(entry))} aria-label={`Remove ${entry.title}`}>
          Remove
        </button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .empty {
    text-align: center;
    padding: 48px 16px;
    color: var(--ink-soft);
  }
  .lead {
    font-size: 18px;
    color: var(--ink);
    margin: 0 0 6px;
  }
  .hint {
    margin: 0;
  }
  .grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--gap);
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  }
  .card {
    background: var(--surface);
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-sm);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    transition: box-shadow var(--transition), transform var(--transition);
  }
  .card:hover {
    box-shadow: var(--shadow-md);
    transform: translateY(-2px);
  }
  .card-main {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .kind {
    align-self: flex-start;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 2px 8px;
    border-radius: 999px;
  }
  .title {
    font-weight: 600;
  }
  .id {
    font-size: 12px;
    color: var(--ink-soft);
    word-break: break-all;
  }
  .remove {
    align-self: flex-start;
    color: var(--danger);
  }
</style>
