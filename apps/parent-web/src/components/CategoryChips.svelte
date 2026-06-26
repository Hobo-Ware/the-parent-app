<script lang="ts">
  import { CATEGORIES } from '@the-parent-app/youtube-curator/discover';

  let { active, onselect }: { active: string; onselect: (category: string) => void } = $props();
</script>

<div class="ytchips" role="group" aria-label="Categories">
  {#each CATEGORIES as category (category)}
    <button class="ytchip" class:active={active === category} onclick={() => onselect(category)}>
      {category}
    </button>
  {/each}
</div>
