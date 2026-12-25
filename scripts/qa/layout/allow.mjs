/**
 * Known violations that do not fail the run. Each entry needs a reason, and is reported once it
 * stops matching. `where` is tested against "<viewport> <state> <view>: <problem>".
 *
 * Example: { where: /^568x320 game-over .*off the screen/, reason: 'Fix planned in step 4' },
 */
export const ALLOWED = [];
