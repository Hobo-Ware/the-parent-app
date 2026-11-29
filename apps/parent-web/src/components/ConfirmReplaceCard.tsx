export default function ConfirmReplaceCard(props: {
  busy: boolean;
  onconfirm: () => void;
  oncancel: () => void;
}) {
  return (
    <div
      class="confirm"
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
    >
      <h1 id="confirm-title">Switch to a different family?</h1>
      <p id="confirm-body" class="sub">
        This browser already manages another family. If you continue, this browser will manage the
        family from the link instead. The other family is not deleted, but you will need its own
        link or recovery code to manage it here again.
      </p>
      <div class="actions">
        <button class="primary" disabled={props.busy} onClick={() => props.onconfirm()}>
          Switch family
        </button>
        <button disabled={props.busy} onClick={() => props.oncancel()}>
          Keep the current family
        </button>
      </div>
    </div>
  );
}
