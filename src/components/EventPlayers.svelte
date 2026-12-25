<script>
  import { t } from '../lib/i18n.js';
  import { classifyChange } from '../lib/utils.js';
  import { listPlayers } from '../lib/eventPlayers.js';

  let { eventId, players = [] } = $props();

  let filter = $state('');
  let sort = $state('rating');
  // A league week can have several hundred players.
  const STEP = 50;
  let shown = $state(STEP);

  let listed = $derived(listPlayers(players, { filter, sort }));

  $effect(() => {
    filter;
    sort;
    eventId;
    shown = STEP;
  });

  let sortOptions = $derived([
    { key: 'rating', label: $t.sortRating },
    { key: 'gain', label: $t.eventSortGain },
    { key: 'loss', label: $t.eventSortLoss },
    { key: 'name', label: $t.colName },
  ]);
</script>

<div class="event-controls">
  <input type="search" placeholder={$t.eventFilter} aria-label={$t.eventFilter} bind:value={filter} />
  <div class="sort-chips" role="group" aria-label={$t.sortBy}>
    {#each sortOptions as opt (opt.key)}
      <button type="button" class="chip" class:active={sort === opt.key} aria-pressed={sort === opt.key} onclick={() => (sort = opt.key)}>{opt.label}</button>
    {/each}
  </div>
</div>

<div class="results-count" role="status">{$t.eventPlayerCount(listed.length)}</div>

{#if listed.length === 0}
  <div class="empty">{$t.eventNoPlayers}</div>
{:else}
  <ul class="results-list">
    {#each listed.slice(0, shown) as p (p.id)}
      {@const tone = classifyChange(p.change)}
      <li>
        <a class="participant" href="#/event/{eventId}/{p.id}">
          <span class="participant-main">
            <span class="participant-name">{p.name}</span>
            <span class="participant-span">{p.initial ? `${p.initial} → ${p.final}` : p.final}</span>
          </span>
          <span class="change-cell" class:positive={tone === 'positive'} class:negative={tone === 'negative'}>{p.change}</span>
        </a>
      </li>
    {/each}
  </ul>
  {#if listed.length > shown}
    <button type="button" class="show-more" onclick={() => (shown += STEP)}>{$t.showMore}</button>
  {/if}
{/if}

<style>
  .event-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.75rem;
    margin-bottom: 0.75rem;
  }

  .event-controls input {
    flex: 1 1 14rem;
    max-width: 24rem;
    min-height: 2.5rem;
    padding: 0.4rem 0.85rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 0.95rem;
  }

  .participant {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 0.7rem 1.25rem;
    color: var(--text);
    text-decoration: none;
  }

  .participant:hover {
    background: #f3f6fe;
  }

  .participant:focus-visible {
    outline-offset: -2px;
  }

  .participant-main {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .participant-name {
    font-weight: 600;
  }

  .participant-span {
    font-size: 0.85rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  @media (max-width: 640px) {
    .event-controls input {
      flex-basis: 100%;
      max-width: none;
    }

    .participant {
      padding: 0.7rem 0.9rem;
    }
  }
</style>
