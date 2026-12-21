import { describe, expect, it } from 'vitest';
import { PerfRecorder } from '../src/game/core/perfLog';

const info = { phase: 'night', area: 'Chapel Courtyard', zombies: 3 };

describe('performance recorder', () => {
  it('reports frame rate, section times and the slowest frame', () => {
    let clock = 0;
    const perf = new PerfRecorder(() => clock);
    perf.start();
    for (const frameMs of [10, 10, 40]) {
      perf.nextFrame(info);
      perf.measure('update', () => perf.measure('mist', () => (clock += frameMs / 2)));
      const endDraw = perf.begin('draw');
      clock += frameMs / 2;
      endDraw();
    }
    perf.nextFrame(info);
    const report = perf.stop(['Screen: 100x50']);

    expect(perf.isRecording).toBe(false);
    expect(report).toContain('Screen: 100x50');
    expect(report).toContain('Average: 50.0 FPS');
    expect(report).toContain('worst 40.0 ms');
    expect(report).toContain('mist: average 10.00 ms, worst 20.0 ms');
    expect(report).toContain('Frames below 60 FPS: 33.3%');
    expect(report.split('Slowest frames:\n')[1]).toMatch(/^ {2}40\.0 ms at 0\.0 s, Chapel Courtyard, 3 zombies left/);
  });

  it('runs work without recording anything while stopped', () => {
    const perf = new PerfRecorder(() => {
      throw new Error('clock must not be read');
    });
    expect(perf.measure('mist', () => 7)).toBe(7);
    perf.begin('draw')();
    perf.nextFrame(info);
    expect(perf.stop([])).toContain('No frames recorded.');
  });
});
