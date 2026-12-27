<script>
  import { getEventDetails } from '../lib/api.js';
  import { hasInAppHistory } from '../lib/router.js';
  import { t, errorText, setPageTitle } from '../lib/i18n.js';
  import { classifyChange } from '../lib/utils.js';
  import { formatDate } from '../lib/format.js';
  import { lang } from '../lib/i18n.js';
  import EventPlayers from '../components/EventPlayers.svelte';
  import Score from '../components/Score.svelte';

  // Without a player the page lists everyone who took part.
  let { eventId, playerId = '' } = $props();

  let event = $state(null);
  let loading = $state(true);
  let error = $state(null);

  $effect(() => {
    eventId; playerId;
    let cancelled = false;
    loading = true;
    error = null;
    event = null;
    getEventDetails(eventId, playerId)
      .then(data => { if (!cancelled) event = data; })
      .catch(e => { if (!cancelled) error = e; })
      .finally(() => { if (!cancelled) loading = false; });
    return () => { cancelled = true; };
  });

  $effect(() => setPageTitle(!loading && event ? event.name : null));

  function goBack() {
    // Going back is only safe once the user has moved around inside the app;
    // otherwise (a shared link opened directly) fall back to this event's
    // player, which is the view this page belongs to.
    if (hasInAppHistory()) window.history.back();
    else window.location.hash = playerId ? `/player/${playerId}` : '/search';
  }

  let wins = $derived(event?.matches?.filter(m => m.result === 'W').length ?? 0);
  let losses = $derived(event?.matches?.filter(m => m.result === 'L').length ?? 0);
</script>

<div class="event-page">
  <button class="back-btn" onclick={goBack}>{$t.back}</button>

  {#if loading}
    <div class="loading">{$t.loadingEvent}</div>
  {:else if error}
    <div class="error">{errorText($t, error)}</div>
  {:else if event}
    <div class="event-header">
      <h1 class="event-title">{event.name}</h1>
      {#if event.date}
        <span class="event-date-badge">{formatDate(event.date, $lang)}</span>
      {/if}
    </div>

    {#if event.players}
      <EventPlayers {eventId} players={event.players} />
    {:else}
    <div class="event-player-card">
      <div class="event-player-name">
        <a href="#/player/{event.player.id}" class="player-link">{event.player.name}</a>
      </div>
      <div class="event-player-stats">
        <div class="event-stat">
          <span class="event-stat-label">{$t.statInitial}</span>
          <span class="event-stat-value mono">{event.player.initial}</span>
        </div>
        <div class="event-stat">
          <span class="event-stat-label">{$t.statChange}</span>
          <span class="event-stat-value mono {classifyChange(event.player.change)}">{event.player.change}</span>
        </div>
        <div class="event-stat">
          <span class="event-stat-label">{$t.statFinal}</span>
          <span class="event-stat-value mono">{event.player.final}</span>
        </div>
        <div class="event-stat">
          <span class="event-stat-label">{$t.statRecord}</span>
          <span class="event-stat-value">
            <span class="positive">{wins} {$t.wonShort}</span>
            ·
            <span class="negative">{losses} {$t.lostShort}</span>
          </span>
        </div>
      </div>
    </div>

    <a class="event-all-link" href="#/event/{eventId}">{$t.eventAllPlayers} →</a>

    {#if event.matches?.length > 0}
      <div class="event-results-card">
        <div class="event-results-meta">
          <span class="event-results-label">{$t.matches}</span>
          <span class="event-results-count">{$t.matchesPlayed(event.matches.length)}</span>
        </div>
        <div class="event-table-wrap">
          <table class="event-table">
            <thead>
              <tr>
                <th>{$t.colResult}</th>
                <th>{$t.colOpponent}</th>
                <th class="rating-col">{$t.colOppRating}</th>
                <th class="change-col">{$t.colPtChange}</th>
                <th>{$t.colScore}</th>
              </tr>
            </thead>
            <tbody>
              {#each event.matches as match, i (i)}
                <tr class={match.result === 'W' ? 'row-win' : 'row-loss'}>
                  <td>
                    <span class="result-badge {match.result === 'W' ? 'win' : 'loss'}">{match.result === 'W' ? $t.wonShort : $t.lostShort}</span>
                  </td>
                  <td class="player-name-col">
                    {#if match.opponentId}
                      <a href="#/event/{eventId}/{match.opponentId}" class="player-link">{match.opponentName}</a>
                    {:else}
                      {match.opponentName}
                    {/if}
                  </td>
                  <td class="rating-col mono">{match.oppRating}</td>
                  <td class="change-col mono {classifyChange(match.pointChange)}">{match.pointChange}</td>
                  <td><Score score={match.score} result={match.result} /></td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    {:else}
      <div class="empty">{$t.noMatchData}</div>
    {/if}
    {/if}
  {/if}
</div>

<style>
  .event-all-link {
    display: inline-flex;
    align-items: center;
    min-height: 2.5rem;
    margin-bottom: 0.75rem;
    font-weight: 600;
  }
</style>
