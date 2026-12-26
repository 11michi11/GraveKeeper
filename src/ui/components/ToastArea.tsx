import type { BridgeState } from '../../bridge';

/** The one message on the screen. The next one in the queue follows when it is dismissed. */
export function ToastArea({ toasts }: { toasts: BridgeState['toasts'] }) {
  const toast = toasts[0];
  return (
    <div class="toast-area" aria-live="polite">
      {toast && (
        <div key={toast.id} class={`toast toast-${toast.tone}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
