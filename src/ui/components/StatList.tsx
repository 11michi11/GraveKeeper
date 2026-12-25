import type { StatLine } from '../itemInfo';

/** Numbers of an item; the values after an upgrade stand in another colour. */
export function StatList({ stats }: { stats: readonly StatLine[] }) {
  if (stats.length === 0) {
    return null;
  }
  return (
    <p class="stat-list">
      {stats.map(({ label, value, next, unit }) => (
        <span key={`${label}:${unit}`}>
          {label} {value}
          {next !== undefined && <strong class="stat-next"> → {next}</strong>} {unit}
        </span>
      ))}
    </p>
  );
}
