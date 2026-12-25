<script>
  import { onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { t, lang } from '../lib/i18n.js';
  import { parseDate, splitRating } from '../lib/utils.js';
  import { formatDate, localeFor } from '../lib/format.js';
  import { isSettled, ratingExtremes, SETTLED_DEVIATION } from '../lib/rating.js';
  import { timeTicks } from '../lib/timeAxis.js';

  let { history = [], fullHeight = false, withControls = false } = $props();

  let canvas = $state();
  let range = $state('all');
  // The y-axis fits the settled ratings; this includes the first, uncertain ones.
  let showEarly = $state(false);
  let chart;

  const LINE = '#1f4fd1';
  const PEAK = '#b43e0a';
  const DAY = 86400000;
  // Room one x-axis label needs, so that neighbours never touch.
  const LABEL_WIDTH = 64;

  // Oldest first, limited to the chosen range. The range is measured back from
  // the player's latest event rather than today, so an inactive player's
  // "1 year" still shows their last year of play instead of an empty chart.
  let points = $derived.by(() => {
    const all = [...history].reverse()
      .map(e => {
        const { value, deviation } = splitRating(e.finalRating);
        return { ...e, x: parseDate(e.date)?.getTime(), value, dev: deviation ?? 0, settled: isSettled(e.finalRating) };
      })
      .filter(e => e.x != null && e.value !== null);
    if (range === 'all' || all.length === 0) return all;
    const last = new Date(all[all.length - 1].x);
    const years = range === '1y' ? 1 : 5;
    const from = new Date(last.getFullYear() - years, last.getMonth(), last.getDate()).getTime();
    return all.filter(e => e.x >= from);
  });

  let extremes = $derived(ratingExtremes(points));

  let peakIndex = $derived(
    extremes ? points.findIndex(e => (e.settled || extremes.provisional) && Math.round(e.value) === extremes.peak) : -1
  );

  /** Lowest and highest value of the uncertainty band over some events. */
  function bounds(list) {
    return [Math.min(...list.map(e => Math.max(0, e.value - e.dev))), Math.max(...list.map(e => e.value + e.dev))];
  }

  // Zooming to the settled ratings only matters when the others exceed them.
  let hasEarly = $derived.by(() => {
    const settled = points.filter(e => e.settled);
    if (settled.length < 2 || settled.length === points.length) return false;
    const [min, max] = bounds(settled);
    return points.some(e => !e.settled && (e.value > max || e.value < min));
  });

  function yRange(list) {
    const shown = hasEarly && !showEarly ? list.filter(e => e.settled) : list;
    const [min, max] = bounds(shown);
    const pad = Math.max(20, (max - min) * 0.08);
    return { min: Math.max(0, Math.floor((min - pad) / 50) * 50), max: Math.ceil((max + pad) / 50) * 50 };
  }

  function buildChart() {
    if (chart) chart.destroy();
    chart = null;
    if (!canvas || points.length === 0) return;

    const tr = $t;
    const locale = localeFor($lang);
    const uiLang = $lang;
    const list = points;
    const peak = peakIndex;
    const dense = list.length > 40;
    const first = list[0].x;
    const last = list[list.length - 1].x;
    // A single event day has no width of its own; give it a month either side.
    const pad = first === last ? 30 * DAY : 0;
    const band = {
      borderWidth: 0,
      backgroundColor: 'rgba(31, 79, 209, 0.12)',
      pointRadius: 0,
      pointHoverRadius: 0,
    };

    chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: [
          { ...band, label: tr.chartUpperBand, data: list.map(e => ({ x: e.x, y: e.value + e.dev })), fill: '+1' },
          {
            label: tr.chartRating,
            data: list.map(e => ({ x: e.x, y: e.value })),
            borderColor: LINE,
            borderWidth: 2.5,
            fill: false,
            segment: {
              borderDash: (ctx) => (list[ctx.p0DataIndex].settled ? undefined : [5, 4]),
              borderColor: (ctx) => (list[ctx.p0DataIndex].settled ? undefined : 'rgba(31, 79, 209, 0.55)'),
            },
            // Individual events are only marked on short ranges; on a long
            // career they would be hundreds of overlapping dots. The peak is
            // always marked.
            pointRadius: list.map((_, i) => (i === peak ? 5 : dense ? 0 : 3)),
            pointBackgroundColor: list.map((_, i) => (i === peak ? '#fff' : LINE)),
            pointBorderColor: list.map((_, i) => (i === peak ? PEAK : LINE)),
            pointBorderWidth: list.map((_, i) => (i === peak ? 2.5 : 0)),
            pointHoverRadius: 5,
            pointHoverBackgroundColor: LINE,
          },
          { ...band, label: tr.chartLowerBand, data: list.map(e => ({ x: e.x, y: Math.max(0, e.value - e.dev) })), fill: '-1' },
        ],
      },
      options: {
        locale,
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        interaction: { mode: 'index', axis: 'x', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            filter: (item) => item.datasetIndex === 1,
            callbacks: {
              title: (items) => {
                const e = list[items[0]?.dataIndex];
                return e ? `${formatDate(e.date, uiLang)} — ${e.eventName}` : '';
              },
              label: (item) => {
                const e = list[item.dataIndex];
                return tr.chartTooltipRating(e.finalRating, e.change);
              },
            },
          },
        },
        scales: {
          x: {
            type: 'linear',
            min: first - pad,
            max: last + pad,
            grid: { display: false },
            afterBuildTicks: (scale) => {
              scale.ticks = timeTicks(scale.min, scale.max, Math.floor(scale.chart.width / LABEL_WIDTH), locale);
            },
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              font: { size: 11 },
              color: '#4a505c',
              callback: (value, i, ticks) => ticks[i].label,
            },
          },
          y: {
            ...yRange(list),
            grid: { color: 'rgba(20, 22, 26, 0.06)' },
            ticks: { font: { size: 11 }, color: '#4a505c', maxTicksLimit: 6, includeBounds: false },
          },
        },
      },
    });
  }

  $effect(() => {
    $t;
    $lang;
    points;
    peakIndex;
    showEarly;
    hasEarly;
    buildChart();
  });

  onDestroy(() => {
    if (chart) chart.destroy();
  });

  let ranges = $derived([
    { key: '1y', label: $t.range1y },
    { key: '5y', label: $t.range5y },
    { key: 'all', label: $t.rangeAll },
  ]);
</script>

{#if points.length > 0 || history.length > 0}
  {#if withControls}
    <div class="chart-head">
      <div class="chart-title">
        <h2>{$t.cardRatingHistory}</h2>
        <span class="chart-legend">
          {$t.chartLegend}{#if extremes}&#32;· <span class="chart-peak">{$t.chartPeak(extremes.peak)}</span>{/if}
        </span>
      </div>
      <div class="segmented" role="group" aria-label={$t.chartRange}>
        {#each ranges as r (r.key)}
          <button type="button" class:active={range === r.key} aria-pressed={range === r.key} onclick={() => (range = r.key)}>{r.label}</button>
        {/each}
      </div>
    </div>
  {/if}
  <div class="chart-container" class:full-height={fullHeight}>
    <canvas bind:this={canvas} role="img" aria-label={extremes ? `${$t.cardRatingHistory}. ${$t.chartPeak(extremes.peak)}` : $t.cardRatingHistory}></canvas>
  </div>
  {#if withControls && extremes && (extremes.excluded || extremes.provisional)}
    <p class="chart-note">
      {extremes.provisional ? $t.chartProvisionalOnly(SETTLED_DEVIATION) : $t.chartEarlyNote(SETTLED_DEVIATION)}
      {#if hasEarly}
        <button type="button" class="link-btn" aria-pressed={showEarly} onclick={() => (showEarly = !showEarly)}>
          {showEarly ? $t.chartHideEarly : $t.chartShowEarly}
        </button>
      {/if}
    </p>
  {/if}
{:else}
  <div class="empty">{$t.noHistoryData}</div>
{/if}

<style>
  .chart-container {
    position: relative;
    width: 100%;
    height: 280px;
  }
  .chart-container.full-height {
    height: 420px;
  }
  .chart-note {
    margin-top: 0.75rem;
    font-size: 0.8rem;
    line-height: 1.5;
    color: var(--text-muted);
  }
  .chart-note .link-btn {
    padding: 0.25rem 0;
    font-size: inherit;
  }
  @media (max-width: 640px) {
    .chart-container { height: 220px; }
    .chart-container.full-height { height: 300px; }
  }
</style>
