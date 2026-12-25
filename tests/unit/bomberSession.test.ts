import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { BasicSession, NullCanvas } from 'cpclocots';

describe('BasicSession with Bomber variants', () => {
  let session: BasicSession | undefined;

  afterEach(() => {
    session?.dispose();
    session = undefined;
    vi.useRealTimers();
  });

  it('boots BOMBER.BAS past missing bomber.bak via ON ERROR GOTO 80 and supports stepping', () => {
    vi.useFakeTimers();
    const errors: Error[] = [];
    session = new BasicSession({
      canvasVm: new NullCanvas(),
      debugMode: true,
      speed: 100,
      onError: (err) => errors.push(err),
    });

    const source = fs.readFileSync(path.resolve(__dirname, '../../public/BOMBER.BAS'), 'utf8');
    const out = session.loadSource(source);
    expect(out.error).toBeUndefined();

    session.debugger.addBreakpoint(80);
    session.run();

    let pressed = false;
    for (let i = 0; i < 40; i += 1) {
      vi.advanceTimersByTime(25);
      if (!pressed && session.debugger.getSnapshot().line === 610) {
        session.pressKey(' ');
        pressed = true;
      }
      if (session.debugger.getSnapshot().state === 'paused') break;
    }

    expect(pressed).toBe(true);
    expect(errors).toHaveLength(0);
    expect(session.debugger.getSnapshot().state).toBe('paused');
    expect(session.debugger.getSnapshot().line).toBe(80);

    session.stepInto();
    vi.runOnlyPendingTimers();
    expect(session.debugger.getSnapshot().line).toBe(90);
    expect(session.debugger.eval('x').value).toBe(2);
  });

  it('compiles BOMB_ORG.BAS and detokenized BOMBARD.BAS without syntax errors', () => {
    session = new BasicSession({
      canvasVm: new NullCanvas(),
      debugMode: true,
    });

    const orgBytes = new Uint8Array(fs.readFileSync(path.resolve(__dirname, '../../public/BOMB_ORG.BAS')));
    const orgLoaded = session.loadBinary(orgBytes);
    expect(orgLoaded.isTokenized).toBe(false);
    expect(orgLoaded.output.error).toBeUndefined();

    const bombardBytes = new Uint8Array(fs.readFileSync(path.resolve(__dirname, '../../public/BOMBARD.BAS')));
    const bombardLoaded = session.loadBinary(bombardBytes);
    expect(bombardLoaded.isTokenized).toBe(true);
    expect(bombardLoaded.output.error).toBeUndefined();
  });

  it('throttles loops at 1x authentic CPC speed and boots BOMBER.BAS past missing bomber.bak', () => {
    vi.useFakeTimers();
    const errors: Error[] = [];
    session = new BasicSession({
      canvasVm: new NullCanvas(),
      debugMode: true,
      emulationSpeed: 1,
      onError: (err) => errors.push(err),
    });

    session.loadSource('10 FOR c=0 TO 100:NEXT\n20 x=1\n30 END');
    session.run();
    vi.advanceTimersByTime(50);
    expect(session.getVariables().xR).toBe(0);
    vi.advanceTimersByTime(250);
    expect(session.getVariables().xR).toBe(1);

    session.setEmulationSpeed(0);
    session.loadSource('10 FOR c=0 TO 100:NEXT\n20 x=2\n30 END');
    session.run();
    vi.advanceTimersByTime(1);
    expect(session.getVariables().xR).toBe(2);

    session.setEmulationSpeed(1);
    const source = fs.readFileSync(path.resolve(__dirname, '../../public/BOMBER.BAS'), 'utf8');
    expect(session.loadSource(source).error).toBeUndefined();
    session.debugger.addBreakpoint(80);
    session.run();

    let pressed = false;
    for (let i = 0; i < 100; i += 1) {
      vi.advanceTimersByTime(25);
      if (!pressed && session.debugger.getSnapshot().line === 610) {
        session.pressKey(' ');
        pressed = true;
      }
      if (session.debugger.getSnapshot().state === 'paused') break;
    }

    expect(pressed).toBe(true);
    expect(errors).toHaveLength(0);
    expect(session.debugger.getSnapshot().line).toBe(80);
  });
});
