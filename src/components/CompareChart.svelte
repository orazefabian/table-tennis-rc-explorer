<script>
  import { onDestroy } from 'svelte';
  import Chart from 'chart.js/auto';
  import { t, lang } from '../lib/i18n.js';
  import { parseDate, splitRating } from '../lib/utils.js';
  import { formatDate, localeFor } from '../lib/format.js';
  import { timeTicks } from '../lib/timeAxis.js';

  // The rating curves of two or more players on one time axis.
  // `series`: [{ name, history, color, dash }], each history newest first.
  let { series = [] } = $props();

  let canvas = $state();
  let chart;

  const LABEL_WIDTH = 64;

  let lines = $derived(
    series
      .map(s => ({
        ...s,
        points: [...s.history].reverse()
          .map(e => ({ x: parseDate(e.date)?.getTime(), y: splitRating(e.finalRating).value, entry: e }))
          .filter(p => p.x != null && p.y !== null),
      }))
      .filter(s => s.points.length > 0)
  );

  function buildChart() {
    if (chart) chart.destroy();
    chart = null;
    if (!canvas || lines.length === 0) return;

    const tr = $t;
    const uiLang = $lang;
    const locale = localeFor(uiLang);

    chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: lines.map(s => ({
          label: s.name,
          data: s.points,
          borderColor: s.color,
          backgroundColor: s.color,
          borderDash: s.dash,
          borderWidth: 2.5,
          pointRadius: s.points.length === 1 ? 4 : 0,
          pointHitRadius: 12,
          pointHoverRadius: 5,
        })),
      },
      options: {
        locale,
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        parsing: false,
        interaction: { mode: 'nearest', axis: 'xy', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => (items[0] ? formatDate(items[0].raw.entry.date, uiLang) : ''),
              label: (item) => `${item.dataset.label}: ${tr.chartTooltipRating(item.raw.entry.finalRating, item.raw.entry.change)}`,
            },
          },
        },
        scales: {
          x: {
            type: 'linear',
            grid: { display: false },
            afterBuildTicks: (scale) => {
              scale.ticks = timeTicks(scale.min, scale.max, Math.floor(scale.chart.width / LABEL_WIDTH), locale);
            },
            min: Math.min(...lines.map(s => s.points[0].x)),
            max: Math.max(...lines.map(s => s.points[s.points.length - 1].x)),
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              font: { size: 11 },
              color: '#4a505c',
              callback: (value, i, ticks) => ticks[i].label,
            },
          },
          y: {
            grace: '5%',
            grid: { color: 'rgba(20, 22, 26, 0.06)' },
            ticks: { font: { size: 11 }, color: '#4a505c', maxTicksLimit: 6 },
          },
        },
      },
    });
  }

  $effect(() => {
    $t;
    $lang;
    lines;
    buildChart();
  });

  onDestroy(() => {
    if (chart) chart.destroy();
  });
</script>

{#if lines.length > 0}
  <div class="compare-chart">
    <canvas bind:this={canvas} role="img" aria-label="{$t.cardRatingHistory}: {lines.map(s => s.name).join(', ')}"></canvas>
  </div>
{:else}
  <div class="empty">{$t.noHistoryData}</div>
{/if}

<style>
  .compare-chart {
    position: relative;
    width: 100%;
    height: 280px;
  }
  @media (max-width: 640px) {
    .compare-chart { height: 220px; }
  }
</style>
