import { Show } from 'solid-js';
import { type AccessRequest } from '@the-parent-app/sync-protocol/messages';
import { fadeIn } from '../lib/fadeIn';
import { timeAgo } from '../lib/timeAgo';
import { TARGET_LABEL } from '../lib/targetLabel';

export default function RequestCard(props: {
  request: AccessRequest;
  nowMs: number;
  busy: boolean;
  onapprove: () => void;
  ondeny: () => void;
}) {
  const byline = () => props.request.channelTitle ?? props.request.title;

  return (
    <article class="vcard">
      <div class="vthumb" classList={{ round: props.request.target === 'channel' }}>
        <Show
          when={props.request.thumbnailUrl}
          fallback={
            <span class="avatar big" aria-hidden="true">
              {props.request.title.slice(0, 1)}
            </span>
          }
        >
          {(src) => (
            <img ref={fadeIn} src={src()} alt="" loading="lazy" referrerpolicy="no-referrer" />
          )}
        </Show>
        <span class="vbadge">{TARGET_LABEL[props.request.target]}</span>
      </div>
      <div class="vmeta">
        <span class="avatar" aria-hidden="true">
          {byline().slice(0, 1)}
        </span>
        <div class="vbody">
          <h3 class="vtitle" title={props.request.title}>
            {props.request.title}
          </h3>
          <Show when={props.request.channelTitle}>
            <p class="vchannel">{props.request.channelTitle}</p>
          </Show>
          <p class="vstats">Asked {timeAgo(props.request.createdAtMs, props.nowMs)}</p>
          <div class="vactions">
            <button class="primary" disabled={props.busy} onClick={() => props.onapprove()}>
              Approve
            </button>
            <button disabled={props.busy} onClick={() => props.ondeny()}>
              Deny
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
