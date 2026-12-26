import type { ComponentChildren } from 'preact';
import type { GameBridge, HudSnapshot } from '../../bridge';
import { BuildCancel, BuildSlot, PotionButton, SkillSlot } from './HudSlots';
import { TargetingButtons } from './TargetingButtons';

/**
 * The bottom edge on touch: structures or skills in the two corners, the bars between them.
 * A row is `is-joined` when it is only buttons and the gaps between them: it then takes touches,
 * so that a near miss starts no thumb stick.
 */
export function TouchBottomBar({
  hud,
  bridge,
  children,
}: {
  hud: HudSnapshot;
  bridge: GameBridge;
  children: ComponentChildren;
}) {
  const [s1, , s3, s4] = hud.skillSlots;
  const isDay = hud.phase === 'day';
  const isTargeting = hud.targetingSkillId !== null;
  const isPlacing = hud.activeBuildDefense !== null;

  const skills = (slots: HudSnapshot['skillSlots'][number][]) => (
    <div class={`corner-main${slots.every((slot) => slot.skillId) ? ' is-joined' : ''}`}>
      {slots.map((slot) => (
        <SkillSlot key={slot.slotIndex} hud={hud} bridge={bridge} slot={slot} />
      ))}
    </div>
  );

  return (
    <footer class="hud-bottom is-touch">
      {isDay ? (
        <div class="corner corner-left">
          <div class="corner-main">
            <BuildSlot hud={hud} bridge={bridge} defenseType="iron_spikes" />
          </div>
        </div>
      ) : (
        <div class="corner corner-left">
          <div class={`corner-top${s1?.skillId ? ' is-joined' : ''}`}>
            <PotionButton hud={hud} bridge={bridge} potionType="hp" />
          </div>
          {skills(hud.skillSlots.slice(0, 2))}
        </div>
      )}

      {children}

      {isDay ? (
        <div class="corner corner-right">
          {isPlacing && (
            <div class="corner-top is-joined">
              <BuildCancel bridge={bridge} />
            </div>
          )}
          <div class="corner-main">
            <BuildSlot hud={hud} bridge={bridge} defenseType="lantern_post" />
          </div>
        </div>
      ) : (
        <div class="corner corner-right">
          {isTargeting ? (
            <div class={`corner-top${s3?.skillId || s4?.skillId ? ' is-joined' : ''}`}>
              <TargetingButtons bridge={bridge} />
            </div>
          ) : (
            <div class={`corner-top${s4?.skillId ? ' is-joined' : ''}`}>
              <PotionButton hud={hud} bridge={bridge} potionType="mana" />
            </div>
          )}
          {skills(hud.skillSlots.slice(2, 4))}
        </div>
      )}
    </footer>
  );
}
