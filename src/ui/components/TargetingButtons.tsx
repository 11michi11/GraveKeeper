import type { GameBridge } from '../../bridge';
import { onPress } from './onPress';

/** Confirm and cancel of a targeted skill on touch, under the right thumb. */
export function TargetingButtons({ bridge }: { bridge: GameBridge }) {
  return (
    <div class="target-buttons">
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
    </div>
  );
}
