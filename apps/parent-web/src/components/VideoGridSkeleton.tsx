import { For, Show } from 'solid-js';

export default function VideoGridSkeleton(props: { count?: number; actions?: boolean }) {
  const slots = () => Array.from({ length: props.count ?? 6 }, (_value, slot) => slot);

  return (
    <ul class="vgrid" aria-hidden="true">
      <For each={slots()}>
        {() => (
          <li class="vcard">
            <span class="vthumb skel" />
            <div class="vmeta">
              <span class="avatar skel" />
              <div class="vbody">
                <span class="skel skel-line" style={{ width: '92%' }} />
                <span class="skel skel-line" style={{ width: '60%' }} />
                <span class="skel skel-line" style={{ width: '38%' }} />
                <Show when={props.actions ?? true}>
                  <div class="vactions">
                    <span class="skel skel-btn" />
                    <span class="skel skel-btn" />
                  </div>
                </Show>
              </div>
            </div>
          </li>
        )}
      </For>
    </ul>
  );
}
