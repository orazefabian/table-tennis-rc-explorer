<script>
  import { t, lang } from '../lib/i18n.js';
  import { getEventNames } from '../lib/api.js';
  import { formatDate } from '../lib/format.js';
  import { previousSeason, seasonHistory, seasonRange, seasonsOf, summarizeSeason, tally, winRate } from '../lib/season.js';
  import RatingChart from './RatingChart.svelte';

  let { matches = [], history = [] } = $props();

  let eventNames = $state({});

  // Request ID prevents a slower in-flight response from overwriting a newer one.
  let nameRequestId = 0;

  // The rating history already names every event the player was rated in, so
  // only events missing from it are looked up — asking the API for hundreds of
  // events at once is slow enough to time out, which left raw "Event 63420"
  // labels on long careers.
  async function loadEventNames() {
    const known = {};
    for (const e of history) if (e.eventId && e.eventName) known[e.eventId] = e.eventName;
    eventNames = known;
    const uniqueIds = [...new Set(matches.map(m => m.eventId).filter(Boolean))].filter(id => !known[id]);
    if (uniqueIds.length === 0) return;
    const thisId = ++nameRequestId;
    try {
      const names = await getEventNames(uniqueIds);
      if (thisId === nameRequestId) eventNames = { ...names, ...known };
    } catch (e) {
      console.error('Failed to load event names:', e);
    }
  }

  $effect(() => {
    matches;
    history;
    loadEventNames();
  });

  function getEventName(eventId) {
    if (!eventId) return 'Unknown Event';
    return eventNames[eventId] || `Event ${eventId}`;
  }

  function getEventPrefix(eventName) {
    if (!eventName || typeof eventName !== 'string') return 'Unknown';
    const dateMatch = eventName.match(/^([^(]+\d{4})/);
    if (dateMatch) return dateMatch[1].trim();
    const parenMatch = eventName.match(/^([^()]+)/);
    return parenMatch ? parenMatch[1].trim() : eventName;
  }

  let availableSeasons = $derived(seasonsOf(matches));

  // Tracks the user's explicit dropdown choice; null means "use the most recent".
  let userSelectedSeason = $state(null);

  // Respects the user's choice if this player has it, otherwise falls back to
  // the most recent season.
  let selectedSeason = $derived(
    userSelectedSeason && availableSeasons.includes(userSelectedSeason) ? userSelectedSeason : availableSeasons[0]
  );

  let season = $derived(selectedSeason ? summarizeSeason(matches, history, selectedSeason) : null);
  let previous = $derived(selectedSeason ? summarizeSeason(matches, history, previousSeason(selectedSeason)) : null);
  let chartHistory = $derived(selectedSeason ? seasonHistory(history, selectedSeason) : []);
  let range = $derived(selectedSeason ? seasonRange(selectedSeason) : null);

  // One group per competition, the most recently played first.
  let competitions = $derived.by(() => {
    if (!season) return [];
    const groups = {};
    for (const m of season.matches) {
      const name = getEventPrefix(getEventName(m.eventId));
      (groups[name] ??= []).push(m);
    }
    return Object.entries(groups).map(([name, list]) => ({ name, ...tally(list) }));
  });

  const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
  const tone = (n) => (n > 0 ? 'positive' : n < 0 ? 'negative' : '');
  const percent = (part) => (winRate(part) === null ? '–' : `${winRate(part)} %`);
  const record = (part) => $t.kpiRecord(part.wins, part.losses);

  // Each tile shows the season's value and, if there was one, last season's.
  let tiles = $derived.by(() => {
    if (!season) return [];
    const before = (value) => (previous && value !== null ? $t.seasonPrevious(value) : '');
    const list = [
      { key: 'record', label: $t.kpiWinRate, value: percent(season), sub: record(season), prev: before(previous && percent(previous)) },
    ];
    if (season.rating) {
      const { start, end, change } = season.rating;
      list.push({
        key: 'rating',
        label: $t.seasonRatingChange,
        value: signed(change),
        tone: tone(change),
        sub: `${start} → ${end}`,
        prev: before(previous?.rating ? signed(previous.rating.change) : null),
      });
    } else if (season.points !== null) {
      list.push({ key: 'points', label: $t.seasonMatchPoints, value: signed(season.points), tone: tone(season.points) });
    }
    if (season.setsWon + season.setsLost > 0) {
      list.push({
        key: 'sets',
        label: $t.seasonSets,
        value: `${season.setsWon}:${season.setsLost}`,
        sub: percent({ wins: season.setsWon, losses: season.setsLost }),
        prev: before(previous && previous.setsWon + previous.setsLost > 0 ? `${previous.setsWon}:${previous.setsLost}` : null),
      });
    }
    for (const [key, label] of [['stronger', $t.seasonVsStronger], ['weaker', $t.seasonVsWeaker]]) {
      const part = season[key];
      list.push({ key, label, value: percent(part), sub: record(part), prev: before(previous && percent(previous[key])) });
    }
    return list;
  });
</script>

<div class="season-stats">
  {#if season}
    <div class="season-header">
      <div>
        <h2>{$t.seasonTitle}</h2>
        <p class="season-caption">
          {formatDate(range.start, $lang)} – {formatDate(range.end, $lang)}{#if competitions.length === 1}&#32;· {competitions[0].name}{/if}
        </p>
      </div>
      <select value={selectedSeason} aria-label={$t.seasonSelect} onchange={(e) => userSelectedSeason = e.currentTarget.value}>
        {#each availableSeasons as label (label)}
          <option value={label}>{label}</option>
        {/each}
      </select>
    </div>

    <section class="season-tiles" aria-label={$t.seasonTitle}>
      {#each tiles as tile (tile.key)}
        <div class="kpi" data-tile={tile.key}>
          <span class="kpi-label">{tile.label}</span>
          <span class="kpi-value" class:positive={tile.tone === 'positive'} class:negative={tile.tone === 'negative'}>{tile.value}</span>
          {#if tile.sub}<span class="kpi-sub">{tile.sub}</span>{/if}
          {#if tile.prev}<span class="kpi-sub season-prev">{tile.prev}</span>{/if}
        </div>
      {/each}
    </section>
    <p class="season-note">{$t.seasonStrengthNote}</p>

    {#if chartHistory.length > 1}
      <section class="overview-card season-chart">
        <h2>{$t.cardRatingHistory}</h2>
        <RatingChart history={chartHistory} />
      </section>
    {/if}

    {#if competitions.length > 1}
      <h2 class="season-subtitle">{$t.seasonCompetitions}</h2>
      <div class="tournament-cards">
        {#each competitions as group (group.name)}
          <div class="tournament-card">
            <h3 class="event-name">{group.name}</h3>
            <div class="card-stats">
              <div class="stat">
                <span class="stat-label">{$t.seasonRecord}</span>
                <span class="stat-value"><span class="positive">{group.wins} {$t.wonShort}</span> · <span class="negative">{group.losses} {$t.lostShort}</span></span>
              </div>
              {#if group.setsWon + group.setsLost > 0}
                <div class="stat">
                  <span class="stat-label">{$t.seasonSets}</span>
                  <span class="stat-value">{group.setsWon}:{group.setsLost}</span>
                </div>
              {/if}
              {#if group.points !== null}
                <div class="stat">
                  <span class="stat-label">{$t.seasonMatchPoints}</span>
                  <span class="stat-value {tone(group.points)}">{signed(group.points)}</span>
                </div>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    {/if}
  {:else}
    <div class="empty">{$t.seasonNoMatches}</div>
  {/if}
</div>

<style>
  .season-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .season-header h2,
  .season-chart h2,
  .season-subtitle {
    font-size: 1.1rem;
    font-weight: 600;
  }

  .season-caption,
  .season-note {
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  .season-header select {
    min-height: 2.5rem;
    padding: 0.4rem 0.8rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 0.95rem;
    cursor: pointer;
  }

  .season-tiles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
    gap: 0.75rem;
  }

  .season-prev {
    margin-top: 0.4rem;
    padding-top: 0.4rem;
    border-top: 1px solid var(--border);
  }

  .season-note {
    margin: 0.6rem 0 1.25rem;
    font-size: 0.8rem;
  }

  .season-chart h2 {
    margin-bottom: 1rem;
  }

  .season-subtitle {
    margin: 1.5rem 0 0.75rem;
  }

  .tournament-cards {
    display: grid;
    gap: 0.75rem;
  }

  .tournament-card {
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 1rem;
    background: var(--surface);
  }

  .event-name {
    margin-bottom: 0.6rem;
    font-size: 1rem;
    font-weight: 600;
  }

  .card-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.5rem;
  }

  .stat {
    display: flex;
    flex-direction: column;
  }

  .stat-label {
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .stat-value {
    font-weight: 500;
  }

  @media (max-width: 640px) {
    .season-tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.5rem;
    }
  }
</style>
