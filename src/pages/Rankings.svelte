<script>
  import { getRankings } from '../lib/api.js';
  import { t, lang, errorText } from '../lib/i18n.js';
  import { formatDate } from '../lib/format.js';
  import { splitRating } from '../lib/utils.js';
  import { COUNTRIES, countryName, filterByName, rankingHash } from '../lib/rankings.js';

  // The filters live in the URL so a ranking can be shared and reloaded.
  let { filters } = $props();

  // Changing a filter only rewrites the URL, so the page keeps its own copy.
  let current = $derived(filters);
  let players = $state.raw([]);
  let loading = $state(true);
  let error = $state(null);
  let name = $state('');
  const STEP = 100;
  let shown = $state(STEP);

  let loadId = 0;
  async function load(f) {
    const thisLoad = ++loadId;
    loading = true;
    error = null;
    try {
      const data = await getRankings(f);
      if (thisLoad !== loadId) return;
      players = data.players;
    } catch (e) {
      if (thisLoad !== loadId) return;
      error = e;
      players = [];
    }
    loading = false;
  }

  $effect(() => { load(current); });
  $effect(() => {
    current;
    name;
    shown = STEP;
  });

  function change(key, value) {
    current = { ...current, [key]: value };
    window.history.replaceState(null, '', rankingHash(current));
  }

  let listed = $derived(filterByName(players, name));
  let countries = $derived.by(() => {
    const codes = COUNTRIES.map(c => c.code);
    if (!codes.includes(current.country)) codes.push(current.country);
    return codes.map(code => ({ code, label: countryName(code, $lang) })).sort((a, b) => a.label.localeCompare(b.label, $lang));
  });
</script>

<div class="rankings-page">
  <h1>{$t.rankingsTitle}</h1>

  <div class="rankings-filters">
    <label>
      <span>{$t.rankingsCountry}</span>
      <select value={current.country} onchange={(e) => change('country', e.currentTarget.value)}>
        {#each countries as c (c.code)}<option value={c.code}>{c.label}</option>{/each}
      </select>
    </label>
    <label>
      <span>{$t.rankingsGender}</span>
      <select value={current.gender} onchange={(e) => change('gender', e.currentTarget.value)}>
        <option value="">{$t.filterAll}</option>
        <option value="F">{$t.sexFemale}</option>
        <option value="M">{$t.sexMale}</option>
      </select>
    </label>
    <label>
      <span>{$t.rankingsActivity}</span>
      <select value={current.months} onchange={(e) => change('months', e.currentTarget.value)}>
        <option value="12">{$t.rankingsMonths(12)}</option>
        <option value="24">{$t.rankingsMonths(24)}</option>
      </select>
    </label>
    <label class="rankings-name">
      <span>{$t.colName}</span>
      <input type="search" placeholder={$t.rankingsFindName} bind:value={name} />
    </label>
  </div>

  {#if error}
    <div class="error">{errorText($t, error)}</div>
  {:else if loading}
    <div class="results-list" role="status" aria-busy="true" aria-label={$t.searching}>
      {#each Array(8) as _, i (i)}
        <div class="result-row skeleton" aria-hidden="true"><span class="sk sk-name"></span><span class="sk sk-rating"></span><span class="sk sk-date"></span></div>
      {/each}
    </div>
  {:else}
    <div class="results-count" role="status">{$t.playersFound(listed.length)}</div>
    {#if listed.length === 0}
      <div class="empty">{$t.rankingsEmpty}</div>
    {:else}
      <ol class="results-list">
        {#each listed.slice(0, shown) as p (p.id)}
          {@const r = splitRating(p.rating)}
          <li>
            <a class="ranking-row" href="#/player/{p.id}">
              <span class="ranking-rank">{p.rank}</span>
              <span class="ranking-main">
                <span class="ranking-player">{p.name}</span>
                <span class="ranking-date">{$t.lastPlayedLabel}: {formatDate(p.lastPlayed, $lang)}</span>
              </span>
              <span class="rating-value">{r.value ?? '–'}{#if r.deviation != null}<span class="rating-dev">±{r.deviation}</span>{/if}</span>
            </a>
          </li>
        {/each}
      </ol>
      {#if listed.length > shown}
        <button type="button" class="show-more" onclick={() => (shown += STEP)}>{$t.showMore}</button>
      {/if}
    {/if}
    <p class="rankings-note">{$t.rankingsNote}</p>
  {/if}
</div>

<style>
  h1 {
    margin-bottom: 1rem;
    font-size: 1.8rem;
  }

  .rankings-filters {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 1.5fr);
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .rankings-filters span {
    display: block;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .rankings-filters select,
  .rankings-filters input {
    width: 100%;
    min-height: 2.75rem;
    padding: 0.4rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 0.95rem;
  }

  .ranking-row {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.7rem 1.25rem;
    color: var(--text);
    text-decoration: none;
  }

  .ranking-row:hover {
    background: #f3f6fe;
  }

  .ranking-row:focus-visible {
    outline-offset: -2px;
  }

  .ranking-rank {
    min-width: 2.75rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
  }

  .ranking-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .ranking-player {
    font-weight: 600;
  }

  .ranking-date,
  .rankings-note {
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .rankings-note {
    margin-top: 0.75rem;
  }

  @media (max-width: 640px) {
    h1 {
      font-size: 1.5rem;
    }

    .rankings-filters {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .ranking-row {
      gap: 0.5rem;
      padding: 0.7rem 0.9rem;
    }

    .ranking-rank {
      min-width: 2.25rem;
    }
  }
</style>
