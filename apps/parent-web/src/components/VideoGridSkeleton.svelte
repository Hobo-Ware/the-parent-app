<script lang="ts">
  let { count = 6, actions = true }: { count?: number; actions?: boolean } = $props();

  let slots = $derived(Array.from({ length: count }, (_value, slot) => slot));
</script>

<ul class="vgrid" aria-hidden="true">
  {#each slots as slot (slot)}
    <li class="vcard">
      <span class="vthumb skel"></span>
      <div class="vmeta">
        <span class="avatar skel"></span>
        <div class="vbody">
          <span class="skel skel-line" style:width="92%"></span>
          <span class="skel skel-line" style:width="60%"></span>
          <span class="skel skel-line" style:width="38%"></span>
          {#if actions}
            <div class="vactions">
              <span class="skel skel-btn"></span>
              <span class="skel skel-btn"></span>
            </div>
          {/if}
        </div>
      </div>
    </li>
  {/each}
</ul>

<style>
  .skel-btn {
    flex: 1;
    height: var(--control-h);
    border-radius: var(--radius-pill);
  }
</style>
