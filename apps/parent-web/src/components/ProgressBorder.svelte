<script lang="ts">
  /**
   * A countdown drawn as a real border around the parent: a rounded-rect SVG
   * stroke that drains uniformly via stroke-dashoffset. pathLength="100"
   * normalizes the perimeter so the speed is even on any button size, with no
   * conic seam or corner artifacts. The parent must be position: relative.
   */
  let { durationMs, radius = 9, strokeWidth = 2 }: {
    durationMs: number;
    radius?: number;
    strokeWidth?: number;
  } = $props();

  let w = $state(0);
  let h = $state(0);
</script>

<div class="pborder" bind:clientWidth={w} bind:clientHeight={h} aria-hidden="true">
  {#if w > 0 && h > 0}
    <svg width={w} height={h} viewBox="0 0 {w} {h}">
      <rect
        x={strokeWidth / 2}
        y={strokeWidth / 2}
        width={w - strokeWidth}
        height={h - strokeWidth}
        rx={radius}
        ry={radius}
        pathLength="100"
        fill="none"
        stroke="currentColor"
        stroke-width={strokeWidth}
        stroke-linecap="round"
        style="--dur: {durationMs}ms"
      />
    </svg>
  {/if}
</div>
