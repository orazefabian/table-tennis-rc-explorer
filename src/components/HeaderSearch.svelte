<script>
  import { t } from '../lib/i18n.js';
  import { navigate } from '../lib/router.js';
  import PlayerPicker from './PlayerPicker.svelte';

  // Always visible on wide screens; on phones an icon opens it over the header.
  let open = $state(false);

  function pick(player) {
    open = false;
    navigate(`/player/${player.id}`);
  }

  function more(q) {
    open = false;
    navigate(`/search?q=${encodeURIComponent(q)}`);
  }
</script>

<div class="header-search" class:open>
  <div class="header-search-box">
    {#key open}
      <PlayerPicker onpick={pick} onmore={more} placeholder={$t.enterNameOrId} autofocus={open} onclose={() => (open = false)} />
    {/key}
  </div>
  <button type="button" class="header-search-toggle" aria-label={$t.openSearch} aria-expanded={open} onclick={() => (open = !open)}>
    {#if open}
      <span aria-hidden="true">✕</span>
    {:else}
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <circle cx="7.5" cy="7.5" r="5.5" /><path d="M12 12l4.5 4.5" />
      </svg>
    {/if}
  </button>
</div>

<style>
  .header-search-box {
    width: 18rem;
  }

  .header-search-toggle {
    display: none;
  }

  @media (max-width: 640px) {
    .header-search-box {
      display: none;
    }

    .header-search-toggle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.5rem;
      height: 2.5rem;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--surface);
      color: var(--text-muted);
      font: inherit;
      cursor: pointer;
    }

    .open {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0 1rem;
      background: var(--surface);
    }

    .open .header-search-box {
      display: block;
      flex: 1;
      width: auto;
    }
  }
</style>
