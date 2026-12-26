import type { GameBridge } from '../../bridge';
import { onPress } from './onPress';

/** Cancel and confirm of a targeted skill on touch, above the right skills; Cast at the edge. */
export function TargetingButtons({ bridge }: { bridge: GameBridge }) {
  return (
    <>
      <button
        type="button"
        class="btn target-btn target-cancel"
        {...onPress(() => bridge.dispatchIntent({ type: 'CANCEL_SKILL_TARGET' }))}
      >
        Cancel
      </button>
      <button
        type="button"
        class="btn target-btn target-cast"
        {...onPress(() => bridge.dispatchIntent({ type: 'CONFIRM_SKILL_TARGET' }))}
      >
        Cast
      </button>
    </>
  );
}
