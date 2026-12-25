<script>
  import { findPlayers, isActive, isPlayerId } from "../lib/search.js";
  import { t, lang, errorText } from "../lib/i18n.js";
  import { rememberQuery, getRecentPlayers, clearRecentPlayers } from "../lib/recent.js";
  import { splitRating, isExactNameMatch, relativeTimeFrom, parseDate } from "../lib/utils.js";
  import { formatDate } from "../lib/format.js";
  import { onDestroy } from "svelte";

  // The query lives in the URL (#/search?q=…) so results survive a reload and
  // come back when returning from a player page via the browser's Back button.
  let { query: urlQuery = "" } = $props();

  let query = $state(urlQuery);
  let results = $state([]);
  let loading = $state(false);
  let error = $state(null);
  let searched = $state(false);
  // Query the current results belong to, so grouping doesn't shift while the
  // user keeps typing before the next search fires.
  let resultsQuery = $state("");
  let sortKey = $state("relevance");
  let recent = $state(getRecentPlayers());
  let activeOnly = $state(false);
  // Short names match over a thousand players, so the list grows in steps.
  const STEP = 50;
  let shown = $state(STEP);

  function clearRecent() {
    clearRecentPlayers();
    recent = [];
  }

  // The top of the rating scale the bar is drawn against; world-class players
  // sit a little above 3000, so anything higher simply fills the bar.
  const BAR_MAX = 3200;

  const enriched = $derived(
    results.map((p, i) => {
      const { value, deviation } = splitRating(p.rating);
      const date = parseDate(p.lastPlayed);
      return {
        ...p,
        order: i,
        value,
        deviation,
        date,
        ago: relativeTimeFrom(date, $lang),
        bar: value == null ? 0 : Math.min(100, Math.round((value / BAR_MAX) * 100)),
        active: isActive(date),
        // A player found by ID is always the one that was meant.
        exact: isPlayerId(resultsQuery) || isExactNameMatch(resultsQuery, p.name),
      };
    })
  );

  const sorted = $derived.by(() => {
    const list = activeOnly ? enriched.filter(p => p.active || isPlayerId(resultsQuery)) : [...enriched];
    if (sortKey === "rating") list.sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
    else if (sortKey === "recent") list.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
    // Relevance: people mostly look for someone who still plays.
    else list.sort((a, b) => b.active - a.active || a.order - b.order);
    return list;
  });

  // Grouping only makes sense for relevance order and when it actually splits.
  const groups = $derived.by(() => {
    const exact = sorted.filter(p => p.exact);
    const rest = sorted.filter(p => !p.exact);
    if (sortKey !== "relevance" || exact.length === 0 || rest.length === 0) {
      return [{ label: null, players: sortKey === "relevance" ? [...exact, ...rest] : sorted }];
    }
    return [
      { label: $t.exactMatches, players: exact },
      { label: $t.similarNames, players: rest },
    ];
  });

  // The groups cut to the part of the list that is shown.
  const visibleGroups = $derived.by(() => {
    let room = shown;
    const out = [];
    for (const g of groups) {
      if (room <= 0) break;
      out.push({ ...g, players: g.players.slice(0, room) });
      room -= g.players.length;
    }
    return out;
  });

  $effect(() => {
    resultsQuery;
    sortKey;
    activeOnly;
    shown = STEP;
  });

  const sortOptions = $derived([
    { key: "relevance", label: $t.sortRelevance },
    { key: "rating", label: $t.sortRating },
    { key: "recent", label: $t.sortRecent },
  ]);

  let debounceTimer;
  // Guards against a slower earlier search overwriting a newer one's results.
  let searchId = 0;
  // The query currently reflected in the URL, so we only rewrite it on change.
  let syncedQuery = urlQuery;

  onDestroy(() => clearTimeout(debounceTimer));

  // Re-run whenever the URL query changes (Back/Forward, reload, shared link).
  $effect(() => {
    if (urlQuery === syncedQuery) return;
    syncedQuery = urlQuery;
    query = urlQuery;
    clearTimeout(debounceTimer);
    if (urlQuery.trim().length >= 2) doSearch({ updateUrl: false });
    else resetSearch();
  });

  function handleInput(e) {
    query = e.target.value;
    clearTimeout(debounceTimer);
    if (query.trim().length >= 2) {
      debounceTimer = setTimeout(doSearch, 400);
    } else {
      resetSearch();
    }
  }

  // Back to the start state: drop results/errors, cancel any search in flight
  // and make sure a late response cannot bring results back.
  function resetSearch() {
    searchId++;
    loading = false;
    results = [];
    resultsQuery = "";
    searched = false;
    error = null;
    if (syncedQuery) {
      syncedQuery = "";
      window.history.replaceState(null, "", "#/search");
    }
  }

  async function doSearch({ updateUrl = true } = {}) {
    const q = query.trim();
    if (q.length < 2) return;

    if (updateUrl && q !== syncedQuery) {
      syncedQuery = q;
      // replaceState keeps typing from stacking one history entry per keystroke.
      window.history.replaceState(null, "", `#/search?q=${encodeURIComponent(q)}`);
    }

    const thisSearch = ++searchId;
    loading = true;
    error = null;
    searched = true;
    // Don't keep showing results (or "no players") of an older query as if they belonged to this one.
    try {
      const found = await findPlayers(q);
      if (thisSearch !== searchId) return;
      results = found;
      resultsQuery = q;
      rememberQuery(q);
    } catch (e) {
      if (thisSearch !== searchId) return;
      error = e;
      results = [];
    }
    if (thisSearch === searchId) loading = false;
  }

  function handleKeydown(e) {
    if (e.key === "Enter") {
      clearTimeout(debounceTimer);
      doSearch();
    }
  }

  if (urlQuery.trim().length >= 2) doSearch({ updateUrl: false });
</script>

<div class="search-page">
  <div class="search-hero">
    <h1>{$t.findAPlayer}</h1>
    <p>{$t.searchSubtitle}</p>
    <div class="search-box">
      <input
        type="text"
        placeholder={$t.enterNameOrId}
        aria-label={$t.enterNameOrId}
        value={query}
        oninput={handleInput}
        onkeydown={handleKeydown}
        autofocus
      />
      <button onclick={() => doSearch()} disabled={loading || query.trim().length < 2} aria-busy={loading}>
        {$t.search}
      </button>
    </div>
  </div>

  {#if query.length > 0 && query.trim().length < 2}
    <div class="hint">{$t.searchMinChars}</div>
  {/if}

  {#if error}
    <div class="error">{errorText($t, error)}</div>
  {/if}

  {#if !searched && !loading && query.trim().length < 2 && recent.length > 0}
    <section class="recent-players" aria-labelledby="recent-title">
      <div class="recent-head">
        <h2 id="recent-title">{$t.recentlyViewed}</h2>
        <button type="button" class="link-btn" onclick={clearRecent}>{$t.clearRecent}</button>
      </div>
      <ul class="results-list">
        {#each recent as p (p.id)}
          {@const r = splitRating(p.rating)}
          <li>
            <a class="result-row recent-row" href="#/player/{p.id}">
              <span class="result-name">
                <span class="name">{p.name}</span>
                <span class="meta">{p.country ? `${p.country} · ` : ""}ID {p.id}</span>
              </span>
              <span class="rating-value">{r.value ?? "–"}{#if r.deviation != null}<span class="rating-dev">±{r.deviation}</span>{/if}</span>
            </a>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if loading}
    <div class="results-list" role="status" aria-busy="true" aria-label={$t.searching}>
      {#each Array(5) as _, i (i)}
        <div class="result-row skeleton" aria-hidden="true">
          <span class="sk sk-name"></span>
          <span class="sk sk-rating"></span>
          <span class="sk sk-date"></span>
        </div>
      {/each}
    </div>
  {:else if searched && !error && results.length === 0}
    <div class="empty">{$t.noPlayersFound(resultsQuery)}</div>
  {:else if results.length > 0}
    <div class="results-toolbar">
      <div class="results-count">{activeOnly && sorted.length < results.length ? $t.playersShownOf(sorted.length, results.length) : $t.playersFound(results.length)}</div>
      <div class="sort-chips" role="group" aria-label={$t.sortBy}>
        {#each sortOptions as opt (opt.key)}
          <button
            type="button"
            class="chip"
            class:active={sortKey === opt.key}
            aria-pressed={sortKey === opt.key}
            onclick={() => (sortKey = opt.key)}
          >{opt.label}</button>
        {/each}
        <button
          type="button"
          class="chip active-only"
          class:active={activeOnly}
          aria-pressed={activeOnly}
          onclick={() => (activeOnly = !activeOnly)}
        >{activeOnly ? "✓ " : ""}{$t.activeOnly}</button>
      </div>
    </div>

    {#if sorted.length === 0}
      <div class="empty">
        {$t.noActivePlayers}
        <button type="button" class="link-btn" onclick={() => (activeOnly = false)}>{$t.showInactive}</button>
      </div>
    {/if}

    {#each visibleGroups as group, gi (gi)}
      {#if group.label}
        <h2 class="results-group-label">{group.label}</h2>
      {/if}
      <ul class="results-list">
        {#each group.players as player (player.id)}
          <li>
            <a class="result-row" class:exact={player.exact && group.label} href="#/player/{player.id}">
              <span class="result-name">
                <span class="name">{player.name}</span>
                <span class="meta">{player.country ? `${player.country} · ` : ""}ID {player.id}</span>
              </span>
              <span class="result-rating">
                {#if player.value != null}
                  <span class="rating-value">
                    {player.value}{#if player.deviation != null}<span
                        class="rating-dev"
                        title={$t.ratingDeviationHint(player.deviation)}
                      >±{player.deviation}</span>{/if}
                  </span>
                  <span class="rating-bar" aria-hidden="true"><span style="width: {player.bar}%"></span></span>
                {:else}
                  <span class="rating-value">{player.rating || "–"}</span>
                {/if}
              </span>
              <span class="result-date">
                {#if player.lastPlayed}
                  <span class="sr-only">{$t.lastPlayedLabel}: </span>
                  <span class="ago">{player.ago || player.lastPlayed}</span>
                  {#if player.ago}<span class="abs">{formatDate(player.lastPlayed, $lang)}</span>{/if}
                {/if}
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {/each}
    {#if sorted.length > shown}
      <button type="button" class="show-more" onclick={() => (shown += STEP)}>{$t.showMore}</button>
    {/if}
  {/if}
</div>

<style>
  @media (min-width: 641px) {
    .active-only {
      margin-left: 0.5rem;
    }
  }
</style>
