<script>
  import { untrack } from 'svelte';
  import { navigate, hasInAppHistory } from '../lib/router.js';
  import { t, errorText, setPageTitle } from '../lib/i18n.js';
  import { getPlayerInfo, getPlayerHistory, getPlayerMatches } from '../lib/api.js';
  import { parseSets, classifyChange, parseDate, splitRating } from '../lib/utils.js';
  import { formatDate } from '../lib/format.js';
  import { lang } from '../lib/i18n.js';
  import { commonOpponents, playerFigures, shortLabels } from '../lib/compare.js';
  import Score from '../components/Score.svelte';
  import PlayerPicker from '../components/PlayerPicker.svelte';
  import CompareChart from '../components/CompareChart.svelte';

  // Compares two players side by side (ratings, curves, common opponents) and
  // shows how the base player and any added ones fared against the opponent.
  // URL: #/compare/<opponentId>?players=<baseId>,<id2>,…  — the first player
  // is the one the comparison was opened from and cannot be removed.
  let { opponentId, playerIds = [] } = $props();

  function sanitize(ids, oppId) {
    return ids.filter((id, i) => /^\d+$/.test(id) && id !== oppId && ids.indexOf(id) === i);
  }

  // Adding/removing players rewrites the URL with replaceState, which fires no
  // hashchange, so the list lives here and only resyncs when the route changes
  // (reload, Back/Forward, a shared link).
  let ids = $derived(sanitize(playerIds, opponentId));

  let baseId = $derived(ids[0] || '');

  // The opponent's data, in the same shape as the entries of `players`.
  let opponentEntry = $state({ status: 'loading' });
  let opponent = $derived(opponentEntry.info ?? null);
  let opponentError = $derived(opponentEntry.status === 'error' ? opponentEntry.error : null);

  // id -> { status: 'loading' | 'ok' | 'error', info, matches, history, eventNames, error }
  let players = $state({});
  // Per-player request tokens: a response is ignored if the player was removed
  // (or re-requested) while it was in flight.
  const tokens = {};

  let opponentLoad = 0;
  $effect(() => {
    const id = opponentId;
    const thisLoad = ++opponentLoad;
    opponentEntry = { status: 'loading' };
    fetchPlayer(id).then(entry => { if (thisLoad === opponentLoad) opponentEntry = entry; });
  });

  $effect(() => {
    const wanted = ids;
    untrack(() => {
      for (const id of wanted) {
        if (!players[id]) loadPlayer(id);
      }
    });
  });

  async function loadPlayer(id) {
    const token = (tokens[id] = (tokens[id] || 0) + 1);
    players[id] = { status: 'loading' };
    const entry = await fetchPlayer(id);
    if (tokens[id] === token && players[id]) players[id] = entry;
  }

  async function fetchPlayer(id) {
    const [info, matchData, history] = await Promise.allSettled([
      getPlayerInfo(id),
      getPlayerMatches(id),
      getPlayerHistory(id),
    ]);

    if (info.status === 'rejected' || matchData.status === 'rejected') {
      const reason = info.status === 'rejected' ? info.reason : matchData.reason;
      return { status: 'error', error: reason };
    }

    // The history has the event names, saving one event-page fetch per match.
    const eventNames = {};
    if (history.status === 'fulfilled') {
      for (const h of history.value) if (h.eventId) eventNames[h.eventId] = h.eventName;
    }
    return {
      status: 'ok',
      info: info.value,
      matches: matchData.value.matches,
      history: history.status === 'fulfilled' ? history.value : [],
      eventNames,
    };
  }

  function dateValue(d) {
    return parseDate(d)?.getTime() ?? 0;
  }

  function summarize(entry) {
    const vs = (entry.matches || [])
      .filter(m => m.opponentId === opponentId)
      .sort((a, b) => dateValue(b.date) - dateValue(a.date));
    let setsWon = 0;
    let setsLost = 0;
    for (const m of vs) {
      const s = parseSets(m.score, m.result);
      if (s) { setsWon += s.setsWon; setsLost += s.setsLost; }
    }
    const wins = vs.filter(m => m.result === 'W').length;
    return {
      matches: vs,
      wins,
      losses: vs.length - wins,
      winPct: vs.length ? Math.round(wins / vs.length * 100) : 0,
      setsWon,
      setsLost,
      lastPlayed: vs[0]?.date || '',
    };
  }

  let rows = $derived(ids.map(id => {
    const entry = players[id] || { status: 'loading' };
    return { id, entry, stats: entry.status === 'ok' ? summarize(entry) : null };
  }));

  function writeUrl(next) {
    const hash = `#/compare/${opponentId}?players=${next.join(',')}`;
    window.history.replaceState(null, '', hash);
  }

  function addPlayer(p) {
    const id = String(p.id);
    if (ids.includes(id) || id === opponentId) return;
    ids = [...ids, id];
    writeUrl(ids);
  }

  function removePlayer(id) {
    if (id === baseId) return;
    ids = ids.filter(x => x !== id);
    delete players[id];
    delete tokens[id];
    writeUrl(ids);
  }

  // Side by side: the base player solid, the opponent dashed, so the curves can
  // be told apart without relying on colour.
  let sides = $derived([
    { id: baseId, entry: players[baseId] || { status: 'loading' }, color: '#1f4fd1', dash: undefined },
    { id: opponentId, entry: opponentEntry, color: '#14161a', dash: [6, 4] },
  ].map(side => {
    const ok = side.entry.status === 'ok';
    return {
      ...side,
      name: side.entry.info?.name || `ID ${side.id}`,
      rating: splitRating(side.entry.info?.rating),
      figures: ok ? playerFigures(side.entry.matches, side.entry.history) : null,
    };
  }));

  let bothLoaded = $derived(sides.every(s => s.entry.status === 'ok'));
  let common = $derived(
    bothLoaded ? commonOpponents(sides[0].entry.matches, sides[1].entry.matches, baseId, opponentId) : []
  );
  const COMMON_STEP = 10;
  let commonShown = $state(COMMON_STEP);

  const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
  const headings = $derived(shortLabels(sides.map((s) => ({ id: s.id, name: s.name }))));

  function goBack() {
    if (hasInAppHistory()) window.history.back();
    else navigate(baseId ? `/player/${baseId}` : '/search');
  }

  function nameOf(row) {
    return row.entry.info?.name || `ID ${row.id}`;
  }

  let opponentName = $derived(opponent?.name || `ID ${opponentId}`);
  $effect(() => setPageTitle(opponent?.name || null));
</script>

<div class="compare-page">
  <button class="back-btn" onclick={goBack}>{$t.back}</button>

  {#if !baseId}
    <div class="error">{$t.compareInvalid}</div>
  {:else if opponentError}
    <div class="error">{errorText($t, opponentError)}</div>
  {:else}
    <h1 class="compare-title">{$t.compareHeading}</h1>

    <section class="compare-sides" aria-label={$t.compareHeading}>
      {#each sides as side (side.id)}
        <div class="compare-side">
          <h2>
            <svg width="26" height="4" aria-hidden="true"><line x1="0" y1="2" x2="26" y2="2" stroke={side.color} stroke-width="3" stroke-dasharray={side.dash?.join(' ')} /></svg>
            <a href="#/player/{side.id}">{side.name}</a>
          </h2>
          {#if side.entry.status === 'error'}
            <p class="row-note row-error">{errorText($t, side.entry.error)}</p>
          {:else if !side.figures}
            <p class="row-note">{$t.loadingPlayer}</p>
          {:else}
            <span class="big-rating">{side.rating.value ?? '–'}{#if side.rating.deviation != null}<span class="rating-dev">±{side.rating.deviation}</span>{/if}</span>
            <dl>
              <div><dt>{$t.kpiWinRate}</dt><dd>{side.figures.winPct === null ? '–' : `${side.figures.winPct} %`} <small>{$t.kpiRecord(side.figures.wins, side.figures.losses)}</small></dd></div>
              <div><dt>{$t.kpiForm}</dt><dd class:positive={side.figures.form > 0} class:negative={side.figures.form < 0}>{side.figures.form === null ? '–' : signed(side.figures.form)}</dd></div>
              <div><dt>{$t.sortRecent}</dt><dd>{side.figures.lastActive ? formatDate(side.figures.lastActive, $lang) : '–'}</dd></div>
            </dl>
          {/if}
        </div>
      {/each}
    </section>

    {#if bothLoaded}
      <section class="overview-card compare-section">
        <h2 class="compare-subtitle">{$t.cardRatingHistory}</h2>
        <CompareChart series={sides.map(({ name, entry, color, dash }) => ({ name, history: entry.history, color, dash }))} />
      </section>
    {/if}

    <h2 class="compare-subtitle">{$t.compareTitle} {opponentName}</h2>
    <section class="compare-section">
      <div class="table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th>{$t.colName}</th>
              <th class="hide-mobile">{$t.colMatches}</th>
              <th>{$t.colWins}</th>
              <th>{$t.colLosses}</th>
              <th class="hide-mobile">{$t.colWinPct}</th>
              <th>{$t.colSets}</th>
              <th class="hide-mobile">{$t.colLastPlayed}</th>
              <th><span class="visually-hidden">{$t.removePlayer}</span></th>
            </tr>
          </thead>
          <tbody>
            {#each rows as row (row.id)}
              <tr class:base-row={row.id === baseId}>
                <td class="opponent-cell">
                  <a href="#/player/{row.id}">{nameOf(row)}</a>
                  {#if row.id === baseId}<span class="base-tag">{$t.basePlayer}</span>{/if}
                  {#if row.entry.status === 'loading'}
                    <div class="row-note">{$t.loadingPlayer}</div>
                  {:else if row.entry.status === 'error'}
                    <div class="row-note row-error">{errorText($t, row.entry.error)}</div>
                  {:else if row.stats.matches.length === 0}
                    <div class="row-note">{$t.noMatchesVsOpponent}</div>
                  {/if}
                </td>
                {#if row.stats && row.stats.matches.length > 0}
                  <td class="hide-mobile">{row.stats.matches.length}</td>
                  <td class="wins-cell">{row.stats.wins}</td>
                  <td class="losses-cell">{row.stats.losses}</td>
                  <td class="hide-mobile">
                    <div class="win-bar-container">
                      <span class="win-bar-track" aria-hidden="true"><span class="win-bar" style="width: {row.stats.winPct}%"></span></span>
                      <span class="win-pct-label">{row.stats.winPct}%</span>
                    </div>
                  </td>
                  <td class="score-cell">{row.stats.setsWon}:{row.stats.setsLost}</td>
                  <td class="date-cell hide-mobile">{formatDate(row.stats.lastPlayed, $lang)}</td>
                {:else}
                  <td class="hide-mobile">–</td><td>–</td><td>–</td><td class="hide-mobile">–</td><td>–</td><td class="hide-mobile">–</td>
                {/if}
                <td class="remove-cell">
                  {#if row.id !== baseId}
                    <button
                      type="button"
                      class="remove-btn"
                      onclick={() => removePlayer(row.id)}
                      aria-label={$t.removePlayerNamed(nameOf(row))}
                      title={$t.removePlayer}
                    >✕</button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <div class="compare-add">
        <h3>{$t.addPlayerToCompare}</h3>
        <PlayerPicker
          onpick={addPlayer}
          exclude={[...ids, opponentId]}
          placeholder={$t.enterPlayerName}
        />
      </div>
    </section>

    <section class="compare-section">
      {#each rows as row (row.id)}
        {#if row.stats && row.stats.matches.length > 0}
          <details class="compare-matches" open={row.id === baseId}>
            <summary>
              <strong>{nameOf(row)}</strong>
              <span class="summary-record">
                {$t.matchCount(row.stats.matches.length)} ·
                <span class="wins-cell">{row.stats.wins}</span>–<span class="losses-cell">{row.stats.losses}</span>
              </span>
            </summary>
            <ul class="match-rows compare-match-list">
              {#each row.stats.matches as m, i (i)}
                <li class="match-row" class:win={m.result === 'W'} class:loss={m.result === 'L'}>
                  <span class="result-badge" class:win={m.result === 'W'} class:loss={m.result === 'L'}>{m.result === 'W' ? $t.wonShort : m.result === 'L' ? $t.lostShort : m.result}</span>
                  <span class="match-opponent">
                    {#if m.eventId}
                      <a href="#/event/{m.eventId}/{row.id}" class="event-link">{row.entry.eventNames[m.eventId] || `Event ${m.eventId}`}</a>
                    {/if}
                    <span class="match-sub">{formatDate(m.date, $lang)}</span>
                  </span>
                  <Score score={m.score} result={m.result} />
                  <span class="match-change change-cell" class:positive={classifyChange(m.pointChange) === 'positive'} class:negative={classifyChange(m.pointChange) === 'negative'}>{m.pointChange}</span>
                </li>
              {/each}
            </ul>
          </details>
        {/if}
      {/each}
    </section>

    {#if bothLoaded}
      <section class="compare-section">
        <h2 class="compare-subtitle">{common.length ? `${$t.commonOpponents} (${common.length})` : $t.commonOpponents}</h2>
        {#if common.length === 0}
          <div class="empty">{$t.noCommonOpponents}</div>
        {:else}
          <div class="table-wrap">
            <table class="common-table">
              <thead>
                <tr>
                  <th>{$t.colOpponent}</th>
                  {#each sides as side, i (side.id)}<th>{headings[i]}</th>{/each}
                </tr>
              </thead>
              <tbody>
                {#each common.slice(0, commonShown) as o (o.id)}
                  <tr>
                    <td class="opponent-cell"><a href="#/player/{o.id}">{o.name}</a></td>
                    {#each [o.a, o.b] as r, i (i)}
                      <td><span class="wins-cell">{r.wins} {$t.wonShort}</span> · <span class="losses-cell">{r.losses} {$t.lostShort}</span></td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          {#if common.length > commonShown}
            <button type="button" class="show-more" onclick={() => (commonShown += COMMON_STEP)}>{$t.showMore}</button>
          {/if}
        {/if}
      </section>
    {/if}
  {/if}
</div>

<style>
  .compare-title {
    font-size: 1.6rem;
    margin-bottom: 1rem;
  }

  .compare-subtitle {
    font-size: 1.1rem;
    font-weight: 600;
    margin-bottom: 0.75rem;
  }

  .compare-sides {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .compare-side {
    padding: 1.1rem 1.25rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
  }

  .compare-side h2 {
    font-size: 1.15rem;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .compare-side h2 a {
    color: var(--text);
  }

  .compare-side svg {
    margin-right: 0.35rem;
    vertical-align: middle;
  }

  .compare-side dl {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1.75rem;
    margin-top: 0.4rem;
  }

  .compare-side dt {
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .compare-side dd {
    font-weight: 600;
  }

  .compare-side small {
    font-size: 0.8rem;
    font-weight: 400;
    color: var(--text-muted);
    white-space: nowrap;
  }

  .compare-match-list {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;
  }

  @media (max-width: 640px) {
    .compare-side {
      padding: 0.8rem 0.9rem;
    }

    .compare-side h2 {
      font-size: 1rem;
    }

    .compare-side dl {
      flex-direction: column;
    }
  }
</style>
