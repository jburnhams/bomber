import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BasicSession,
  type Breakpoint,
  type DebugEvent,
  type DebugState,
  type ErrorInfo,
  type StackFrame,
} from 'cpclocots';
import type { ConsoleLine } from 'strata-react';
import {
  DEFAULT_VARIANT_ID,
  decodeBasicVariables,
  extractBomberTelemetry,
  getVariant,
  getVariantAssetUrl,
  type BomberTelemetry,
  type BomberVariant,
  type BomberVariantId,
  type DecodedVariable,
} from '../programs/bomberVariants';

export type PaletteMode = 'color' | 'green' | 'grey';

export type SpeedPreset = '0.25x' | '0.5x' | '1x' | '2x' | 'max';

export const DEFAULT_SPEED_PRESET: SpeedPreset = '1x';

export const SPEED_PRESET_MULTIPLIERS: Record<SpeedPreset, number> = {
  '0.25x': 0.25,
  '0.5x': 0.5,
  '1x': 1,
  '2x': 2,
  max: 0,
};

const EMPTY_MEMORY = new Uint8Array(65536);

export interface BasicDebuggerState {
  variant: BomberVariant;
  source: string;
  isTokenized: boolean;
  amsdosName?: string;
  loading: boolean;
  loadError: string | null;
  syntaxError: string | null;
  runtimeError: string | null;
  debugState: DebugState;
  currentLine: number | string;
  variables: DecodedVariable[];
  telemetry: BomberTelemetry;
  callStack: StackFrame[];
  breakpoints: Breakpoint[];
  lastError: ErrorInfo | null;
  speedPreset: SpeedPreset;
  soundEnabled: boolean;
  palette: PaletteMode;
  breakOnError: boolean;
  memoryBytes: Uint8Array;
  consoleLines: ConsoleLine[];
}

export function useBasicDebugger(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
) {
  const sessionRef = useRef<BasicSession | null>(null);
  const prevRawVarsRef = useRef<Record<string, unknown>>({});
  const nextLineIdRef = useRef(1);
  const rafRef = useRef<number | null>(null);
  const variantRef = useRef<BomberVariant>(getVariant(DEFAULT_VARIANT_ID));

  const [variantId, setVariantId] = useState<BomberVariantId>(DEFAULT_VARIANT_ID);
  const [source, setSource] = useState('');
  const [isTokenized, setIsTokenized] = useState(false);
  const [amsdosName, setAmsdosName] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syntaxError, setSyntaxError] = useState<string | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [debugState, setDebugState] = useState<DebugState>('idle');
  const [currentLine, setCurrentLine] = useState<number | string>(0);
  const [variables, setVariables] = useState<DecodedVariable[]>([]);
  const [telemetry, setTelemetry] = useState<BomberTelemetry>(() =>
    extractBomberTelemetry({}, getVariant(DEFAULT_VARIANT_ID)),
  );
  const [callStack, setCallStack] = useState<StackFrame[]>([]);
  const [breakpoints, setBreakpoints] = useState<Breakpoint[]>([]);
  const [lastError, setLastError] = useState<ErrorInfo | null>(null);
  const [speedPreset, setSpeedPresetState] = useState<SpeedPreset>(DEFAULT_SPEED_PRESET);
  const [soundEnabled, setSoundEnabledState] = useState(true);
  const [palette, setPaletteState] = useState<PaletteMode>('color');
  const [breakOnError, setBreakOnErrorState] = useState(false);
  const [memoryBytes, setMemoryBytes] = useState<Uint8Array>(EMPTY_MEMORY);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([
    { id: 0, level: 'info', text: 'Pause execution to evaluate BASIC expressions or run statements.' },
  ]);

  const appendConsole = useCallback((text: string, level: ConsoleLine['level'] = 'info') => {
    const id = nextLineIdRef.current;
    nextLineIdRef.current += 1;
    setConsoleLines((prev) => [...prev.slice(-199), { id, text, level }]);
  }, []);

  const syncFromSession = useCallback((session: BasicSession, trackChanges: boolean) => {
    const snap = session.debugger.getSnapshot();
    const rawVars = snap.variables as Record<string, unknown>;
    const decoded = decodeBasicVariables(rawVars, trackChanges ? prevRawVarsRef.current : {});
    if (trackChanges) {
      prevRawVarsRef.current = { ...rawVars };
    }
    setDebugState(snap.state);
    setCurrentLine(snap.line);
    setVariables(decoded);
    setTelemetry(extractBomberTelemetry(rawVars, variantRef.current));
    setCallStack(session.debugger.getCallStack());
    setBreakpoints([...session.debugger.getBreakpoints()].sort((a, b) => a.line - b.line));
    setLastError(snap.error ?? null);
  }, []);

  const scheduleSync = useCallback(
    (session: BasicSession) => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        if (sessionRef.current === session) {
          syncFromSession(session, false);
        }
      });
    },
    [syncFromSession],
  );

  // Create BasicSession bound to canvas & container (StrictMode-safe)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas) return;

    const session = new BasicSession({
      canvas,
      container: container ?? undefined,
      keyboardTarget: container ?? canvas,
      shouldIgnoreKey: (event) =>
        event.key === 'F5' || event.key === 'F10' || event.key === 'F11' || event.key === 'Escape',
      palette: 'color',
      soundEnabled: true,
      debugMode: true,
      speed: 100,
      emulationSpeed: SPEED_PRESET_MULTIPLIERS[DEFAULT_SPEED_PRESET],
      randomMode: 'cpc',
      storagePrefix: 'bomber:',
      onError: (err) => {
        setRuntimeError(err.message);
        appendConsole(err.message, 'error');
      },
      onStateChange: () => {
        scheduleSync(session);
      },
    });
    session.debugger.setBreakOnError(false);

    const listener = (event: DebugEvent) => {
      if (
        event.type === 'paused' ||
        event.type === 'breakpoint' ||
        event.type === 'error' ||
        event.type === 'step'
      ) {
        syncFromSession(session, true);
        if (event.type === 'breakpoint' && event.breakpoint) {
          appendConsole(`Hit breakpoint at line ${event.breakpoint.line}`, 'warning');
        } else if (event.type === 'error' && event.snapshot.error) {
          appendConsole(`Error at line ${event.snapshot.error.line}: ${event.snapshot.error.message}`, 'error');
        }
      } else {
        scheduleSync(session);
      }
    };
    session.debugger.on(listener);
    sessionRef.current = session;

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      session.debugger.off(listener);
      session.dispose();
      sessionRef.current = null;
    };
  }, [appendConsole, canvasRef, containerRef, scheduleSync, syncFromSession]);

  // Load selected Bomber variant
  useEffect(() => {
    const variant = getVariant(variantId);
    variantRef.current = variant;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);
      setSyntaxError(null);
      setRuntimeError(null);
      prevRawVarsRef.current = {};

      try {
        const res = await fetch(getVariantAssetUrl(variant));
        if (!res.ok) {
          throw new Error(`Failed to load ${variant.fileName} (${res.status})`);
        }
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const bytes = new Uint8Array(buffer);
        const session = sessionRef.current;
        if (!session) return;

        session.debugger.clearBreakpoints();
        const loaded = session.loadBinary(bytes);
        setSource(loaded.source);
        setIsTokenized(loaded.isTokenized);
        setAmsdosName(loaded.amsdosName);
        if (loaded.output.error) {
          setSyntaxError(loaded.output.error.message);
        }
        setMemoryBytes(session.getMemory(0, 65536));
        syncFromSession(session, false);
        appendConsole(
          `Loaded ${variant.fileName}${loaded.isTokenized ? ' (detokenized AMSDOS binary)' : ''}`,
          'info',
        );
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [appendConsole, syncFromSession, variantId]);

  // Periodic lightweight telemetry/line refresh when running
  useEffect(() => {
    if (debugState !== 'running') return;
    const id = window.setInterval(() => {
      const session = sessionRef.current;
      if (session) {
        syncFromSession(session, false);
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [debugState, syncFromSession]);

  const run = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.activateSound();
    prevRawVarsRef.current = {};
    setLastError(null);
    setSyntaxError(null);
    setRuntimeError(null);
    const out = session.run();
    if (out.error) {
      setSyntaxError(out.error.message);
    }
    syncFromSession(session, false);
    containerRef.current?.focus();
  }, [containerRef, syncFromSession]);

  const pause = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.pause();
    syncFromSession(session, true);
  }, [syncFromSession]);

  const resume = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    setRuntimeError(null);
    session.activateSound();
    session.resume();
    syncFromSession(session, false);
    containerRef.current?.focus();
  }, [containerRef, syncFromSession]);

  const stepInto = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.stepInto();
    syncFromSession(session, false);
  }, [syncFromSession]);

  const stepOver = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.stepOver();
    syncFromSession(session, false);
  }, [syncFromSession]);

  const stepOut = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.stepOut();
    syncFromSession(session, false);
  }, [syncFromSession]);

  const reset = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    prevRawVarsRef.current = {};
    session.reset();
    setLastError(null);
    setSyntaxError(null);
    setRuntimeError(null);
    setMemoryBytes(session.getMemory(0, 65536));
    syncFromSession(session, false);
  }, [syncFromSession]);

  const setSpeedPreset = useCallback((preset: SpeedPreset) => {
    setSpeedPresetState(preset);
    sessionRef.current?.setEmulationSpeed(SPEED_PRESET_MULTIPLIERS[preset]);
  }, []);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundEnabledState(enabled);
    sessionRef.current?.setSoundEnabled(enabled);
  }, []);

  const setPalette = useCallback((nextPalette: PaletteMode) => {
    setPaletteState(nextPalette);
    sessionRef.current?.setPalette(nextPalette);
  }, []);

  const setBreakOnError = useCallback((enabled: boolean) => {
    setBreakOnErrorState(enabled);
    sessionRef.current?.debugger.setBreakOnError(enabled);
  }, []);

  const toggleBreakpoint = useCallback(
    (line: number, condition?: string) => {
      const session = sessionRef.current;
      if (!session) return;
      const existing = session.debugger.getBreakpoints().find((bp) => bp.line === line);
      if (existing && condition === undefined) {
        session.debugger.removeBreakpoint(line);
      } else {
        session.debugger.addBreakpoint(line, condition);
      }
      syncFromSession(session, false);
    },
    [syncFromSession],
  );

  const setBreakpointEnabled = useCallback(
    (line: number) => {
      const session = sessionRef.current;
      if (!session) return;
      session.debugger.toggleBreakpoint(line);
      syncFromSession(session, false);
    },
    [syncFromSession],
  );

  const addBreakpoint = useCallback(
    (line: number, condition?: string) => {
      const session = sessionRef.current;
      if (!session) return;
      session.debugger.addBreakpoint(line, condition);
      syncFromSession(session, false);
    },
    [syncFromSession],
  );

  const removeBreakpoint = useCallback(
    (line: number) => {
      const session = sessionRef.current;
      if (!session) return;
      session.debugger.removeBreakpoint(line);
      syncFromSession(session, false);
    },
    [syncFromSession],
  );

  const clearBreakpoints = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.debugger.clearBreakpoints();
    syncFromSession(session, false);
  }, [syncFromSession]);

  const runConsoleCommand = useCallback(
    (input: string) => {
      appendConsole(input, 'echo');
      const session = sessionRef.current;
      if (!session) return;
      const evalResult = session.debugger.eval(input);
      if (!evalResult.error) {
        appendConsole(String(evalResult.value), 'info');
        return;
      }
      const execResult = session.debugger.exec(input);
      if (!execResult.error) {
        appendConsole('OK', 'info');
        syncFromSession(session, true);
        return;
      }
      const msg = execResult.error.includes('Command not allowed') ? execResult.error : evalResult.error;
      appendConsole(msg, 'error');
    },
    [appendConsole, syncFromSession],
  );

  const refreshMemory = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    setMemoryBytes(session.getMemory(0, 65536));
  }, []);

  const pressKey = useCallback((key: string) => {
    const session = sessionRef.current;
    if (!session) return;
    session.activateSound();
    session.pressKey(key);
    containerRef.current?.focus();
  }, [containerRef]);

  const selectVariant = useCallback((id: BomberVariantId) => {
    setVariantId(id);
  }, []);

  const state: BasicDebuggerState = {
    variant: getVariant(variantId),
    source,
    isTokenized,
    amsdosName,
    loading,
    loadError,
    syntaxError,
    runtimeError,
    debugState,
    currentLine,
    variables,
    telemetry,
    callStack,
    breakpoints,
    lastError,
    speedPreset,
    soundEnabled,
    palette,
    breakOnError,
    memoryBytes,
    consoleLines,
  };

  return {
    state,
    actions: {
      run,
      pause,
      resume,
      stepInto,
      stepOver,
      stepOut,
      reset,
      setSpeedPreset,
      setSoundEnabled,
      setPalette,
      setBreakOnError,
      toggleBreakpoint,
      setBreakpointEnabled,
      addBreakpoint,
      removeBreakpoint,
      clearBreakpoints,
      runConsoleCommand,
      refreshMemory,
      pressKey,
      selectVariant,
    },
  };
}
