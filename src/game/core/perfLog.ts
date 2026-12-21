/** `update` covers all game logic including mist, lighting and combat; `draw` is Phaser rendering. */
export const PERF_SECTIONS = ['mist', 'lighting', 'combat', 'update', 'draw'] as const;
export type PerfSection = (typeof PERF_SECTIONS)[number];

export interface PerfFrameInfo {
  readonly phase: string;
  readonly area: string;
  readonly zombies: number;
}

interface PerfFrame extends PerfFrameInfo {
  readonly atMs: number;
  readonly durationMs: number;
  readonly sections: Readonly<Record<PerfSection, number>>;
}

const MAX_FRAMES = 20000;
const SLOWEST_COUNT = 5;

const emptySections = (): Record<PerfSection, number> => ({
  mist: 0,
  lighting: 0,
  combat: 0,
  update: 0,
  draw: 0,
});

function percentile(sorted: readonly number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
}

const ms = (value: number): string => `${value.toFixed(1)} ms`;

/** Records how long each frame and its main parts take; does nothing while not recording. */
export class PerfRecorder {
  private frames: PerfFrame[] = [];
  private current = emptySections();
  private frameStartMs: number | null = null;
  private startMs = 0;
  private active = false;

  constructor(private readonly now: () => number = () => performance.now()) {}

  get isRecording(): boolean {
    return this.active;
  }

  start(): void {
    this.frames = [];
    this.current = emptySections();
    this.frameStartMs = null;
    this.startMs = this.now();
    this.active = true;
  }

  /** Runs `work`, adding its duration to `section` while recording. */
  measure<T>(section: PerfSection, work: () => T): T {
    if (!this.active) {
      return work();
    }
    const end = this.begin(section);
    const result = work();
    end();
    return result;
  }

  /** Starts timing `section`; the returned function stops it. */
  begin(section: PerfSection): () => void {
    if (!this.active) {
      return () => {};
    }
    const target = this.current;
    const startedAt = this.now();
    return () => {
      target[section] += this.now() - startedAt;
    };
  }

  /** Call once at the start of every frame; closes the previous frame. */
  nextFrame(info: PerfFrameInfo): void {
    if (!this.active) {
      return;
    }
    const now = this.now();
    if (this.frameStartMs !== null && this.frames.length < MAX_FRAMES) {
      this.frames.push({
        ...info,
        atMs: this.frameStartMs - this.startMs,
        durationMs: now - this.frameStartMs,
        sections: this.current,
      });
    }
    this.current = emptySections();
    this.frameStartMs = now;
  }

  /** Stops recording and returns a plain-text report; `context` lines describe the device. */
  stop(context: readonly string[]): string {
    this.active = false;
    const { frames } = this;
    const lines = ['GraveKeeper performance report', ...context];
    if (frames.length === 0) {
      return [...lines, 'No frames recorded.'].join('\n');
    }

    const durations = frames.map((f) => f.durationMs).sort((a, b) => a - b);
    const totalMs = durations.reduce((sum, d) => sum + d, 0);
    const shareAbove = (limitMs: number) =>
      `${((100 * durations.filter((d) => d > limitMs).length) / frames.length).toFixed(1)}%`;
    const places = [...new Set(frames.map((f) => `${f.area} (${f.phase})`))];

    lines.push(
      `Places: ${places.join(', ')}`,
      `Most zombies left: ${frames.reduce((most, f) => Math.max(most, f.zombies), 0)}`,
      `Recorded: ${(totalMs / 1000).toFixed(1)} s, ${frames.length} frames`,
      `Average: ${((1000 * frames.length) / totalMs).toFixed(1)} FPS`,
      `Frame time: median ${ms(percentile(durations, 0.5))}, 95% under ${ms(percentile(durations, 0.95))}, 99% under ${ms(percentile(durations, 0.99))}, worst ${ms(durations[durations.length - 1]!)}`,
      `Frames below 60 FPS: ${shareAbove(17.5)}, below 30 FPS: ${shareAbove(34)}`,
      'Processor time per frame (update includes mist, lighting and combat):',
    );
    for (const section of PERF_SECTIONS) {
      let sum = 0;
      let worst = 0;
      for (const f of frames) {
        sum += f.sections[section];
        worst = Math.max(worst, f.sections[section]);
      }
      lines.push(`  ${section}: average ${(sum / frames.length).toFixed(2)} ms, worst ${ms(worst)}`);
    }

    lines.push('Slowest frames:');
    const slowest = [...frames].sort((a, b) => b.durationMs - a.durationMs).slice(0, SLOWEST_COUNT);
    for (const f of slowest) {
      const parts = PERF_SECTIONS.map((s) => `${s} ${f.sections[s].toFixed(1)}`).join(', ');
      lines.push(
        `  ${ms(f.durationMs)} at ${(f.atMs / 1000).toFixed(1)} s, ${f.area}, ${f.zombies} zombies left (${parts})`,
      );
    }
    return lines.join('\n');
  }
}
