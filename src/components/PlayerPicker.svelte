<script>
  import { onDestroy } from 'svelte';
  import { findPlayers } from '../lib/search.js';
  import { t, errorText } from '../lib/i18n.js';

  // A compact "find any Ratings Central player" box. Picking a result calls
  // `onpick(player)` and clears the box; players whose IDs are in `exclude`
  // are left out of the results.
  let { onpick, exclude = [], placeholder = '', autofocus = false, onclose = () => {} } = $props();

  let root = $state();
  let input = $state();
  $effect(() => {
    if (autofocus) input?.focus();
  });

  let query = $state('');
  let expanded = $state(false);
  let results = $state([]);
  let loading = $state(false);
  let error = $state(null);
  let searched = $state(false);

  let debounceTimer;
  // Guards against a slower earlier search overwriting a newer one's results.
  let searchId = 0;

  onDestroy(() => clearTimeout(debounceTimer));

  let visible = $derived(results.filter(p => !exclude.includes(String(p.id))));

  function reset() {
    clearTimeout(debounceTimer);
    searchId++;
    query = '';
    results = [];
    searched = false;
    loading = false;
    error = null;
  }

  // Moving between the field and a result stays inside this picker. Keep the
  // query and results when dismissing so focusing the field can reopen them.
  function handleInteraction(e) {
    expanded = root.contains(e.target);
  }

  function handleInput(e) {
    expanded = true;
    query = e.target.value;
    clearTimeout(debounceTimer);
    if (query.trim().length >= 2) {
      debounceTimer = setTimeout(doSearch, 400);
    } else {
      searchId++;
      results = [];
      searched = false;
      loading = false;
    }
  }

  function handleKeydown(e) {
    if (e.key === 'Enter') {
      clearTimeout(debounceTimer);
      doSearch();
    }
  }

  // Arrow keys walk through the box and its results, Escape leaves them.
  function handleNavigation(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      reset();
      input?.focus();
      onclose();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const stops = [input, ...root.querySelectorAll('.picker-results li button')];
    const next = stops.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    if (next < 0 || next >= stops.length) return;
    e.preventDefault();
    stops[next].focus();
  }

  async function doSearch() {
    const q = query.trim();
    if (q.length < 2) return;
    const thisSearch = ++searchId;
    loading = true;
    error = null;
    searched = true;
    try {
      const found = await findPlayers(q);
      if (thisSearch !== searchId) return;
      results = found;
    } catch (e) {
      if (thisSearch !== searchId) return;
      error = e;
      results = [];
    }
    if (thisSearch === searchId) loading = false;
  }

  function pick(player) {
    reset();
    onpick(player);
  }
</script>

<svelte:document onpointerdown={handleInteraction} onfocusin={handleInteraction} />
<svelte:window onhashchange={() => (expanded = false)} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="player-picker" bind:this={root} onkeydown={handleNavigation}>
  <input
    type="search"
    bind:this={input}
    placeholder={placeholder || $t.enterPlayerName}
    aria-label={placeholder || $t.enterPlayerName}
    value={query}
    oninput={handleInput}
    onkeydown={handleKeydown}
  />

  {#if expanded && query.trim().length > 0}
    <div class="picker-results">
      {#if query.trim().length < 2}
        <div class="picker-note">{$t.searchMinChars}</div>
      {:else if loading}
        <div class="picker-note">{$t.searching}</div>
      {:else if error}
        <div class="picker-note picker-error">{errorText($t, error)}</div>
      {:else if searched && visible.length === 0}
        <div class="picker-note">{$t.noPlayersFound(query.trim())}</div>
      {:else}
        <ul>
          {#each visible as player (player.id)}
            <li>
              <button type="button" onclick={() => pick(player)}>
                <span class="picker-name">{player.name}</span>
                <span class="picker-meta">{player.rating} · ID {player.id}</span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>
