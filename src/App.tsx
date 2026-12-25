import { useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  StepForward,
  CornerDownRight,
  CornerUpLeft,
} from 'lucide-react';
import {
  Alert,
  Button,
  ColorSchemeChoice,
  CommandLegend,
  NativeSelect,
  PaletteChoice,
  Status,
  Switch,
  ToggleGroup,
  Toolbar,
  ToolbarSeparator,
  useCommands,
  type Command,
  type Tone,
} from 'strata-react';
import { BasicCodeViewer } from './components/BasicCodeViewer';
import { CpcScreenPanel } from './components/CpcScreenPanel';
import { DebuggerSidebar } from './components/DebuggerSidebar';
import { useBasicDebugger, type PaletteMode, type SpeedPreset } from './hooks/useBasicDebugger';
import { BOMBER_VARIANTS, type BomberVariantId } from './programs/bomberVariants';

const PALETTE_OPTIONS = [
  { value: 'color', label: 'Color' },
  { value: 'green', label: 'Green' },
  { value: 'grey', label: 'Grey' },
];

const SPEED_OPTIONS = [
  { value: '0.25x', label: '0.25×' },
  { value: '0.5x', label: '0.5×' },
  { value: '1x', label: '1× CPC' },
  { value: '2x', label: '2×' },
  { value: 'max', label: 'Max' },
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenContainerRef = useRef<HTMLDivElement | null>(null);
  const [focusLine, setFocusLine] = useState<number | null>(null);

  const { state, actions } = useBasicDebugger(canvasRef, screenContainerRef);

  const statusInfo = useMemo<{ tone: Tone; label: string }>(() => {
    if (state.loading) return { tone: 'info', label: 'Loading' };
    if (state.loadError || state.syntaxError || state.lastError || state.runtimeError) {
      return { tone: 'danger', label: `Error · line ${state.lastError?.line ?? state.currentLine}` };
    }
    if (state.debugState === 'paused') {
      return { tone: 'warning', label: `Paused · line ${state.currentLine}` };
    }
    if (state.debugState === 'stepping') {
      return { tone: 'info', label: `Stepping · line ${state.currentLine}` };
    }
    if (state.debugState === 'running') {
      return { tone: 'success', label: `Running · line ${state.currentLine}` };
    }
    return { tone: 'neutral', label: 'Ready' };
  }, [
    state.currentLine,
    state.debugState,
    state.lastError,
    state.loadError,
    state.loading,
    state.runtimeError,
    state.syntaxError,
  ]);

  const commands = useMemo<Command[]>(
    () => [
      {
        id: 'run-resume',
        keys: ['F5'],
        claim: true,
        label: state.debugState === 'paused' ? 'Continue' : 'Run',
        run: () => {
          if (state.debugState === 'paused' || state.debugState === 'stepping') actions.resume();
          else actions.run();
        },
      },
      {
        id: 'step-over',
        keys: ['F10'],
        label: 'Step Over',
        disabled: state.debugState !== 'paused',
        run: actions.stepOver,
      },
      {
        id: 'step-into',
        keys: ['F11'],
        claim: true,
        label: 'Step Into',
        disabled: state.debugState !== 'paused',
        run: actions.stepInto,
      },
      {
        id: 'step-out',
        keys: ['Shift+F11'],
        label: 'Step Out',
        disabled: state.debugState !== 'paused',
        run: actions.stepOut,
      },
      {
        id: 'pause',
        keys: ['Escape'],
        label: 'Pause',
        disabled: state.debugState !== 'running' && state.debugState !== 'stepping',
        run: actions.pause,
      },
    ],
    [actions, state.debugState],
  );

  useCommands(commands);

  const isRunning = state.debugState === 'running' || state.debugState === 'stepping';
  const isPaused = state.debugState === 'paused';

  const errorMessage =
    state.loadError || state.syntaxError || state.lastError?.message || state.runtimeError || null;

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border bg-surface px-4 py-3">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="type-title text-foreground">Bomber</h1>
            <span className="type-body-sm text-muted-foreground">
              Amstrad CPC · Locomotive BASIC Debugger
            </span>
            <Status tone={statusInfo.tone}>{statusInfo.label}</Status>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <NativeSelect
              aria-label="Bomber variant"
              size="sm"
              value={state.variant.id}
              onChange={(e) => actions.selectVariant(e.target.value as BomberVariantId)}
            >
              {BOMBER_VARIANTS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.shortLabel}
                </option>
              ))}
            </NativeSelect>
            <PaletteChoice compact />
            <ColorSchemeChoice compact />
          </div>
        </div>
      </header>

      <div className="border-b border-border bg-surface px-4 py-2">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
          <Toolbar label="Debugger transport">
            <Button variant="default" size="sm" onClick={actions.run} disabled={state.loading}>
              <Play aria-hidden />
              Run
            </Button>
            {isPaused ? (
              <Button variant="outline" size="sm" onClick={actions.resume}>
                <Play aria-hidden />
                Continue
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={actions.pause} disabled={!isRunning}>
                <Pause aria-hidden />
                Pause
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={actions.stepInto} disabled={!isPaused}>
              <StepForward aria-hidden />
              Step Into
            </Button>
            <Button variant="outline" size="sm" onClick={actions.stepOver} disabled={!isPaused}>
              <CornerDownRight aria-hidden />
              Step Over
            </Button>
            <Button variant="outline" size="sm" onClick={actions.stepOut} disabled={!isPaused}>
              <CornerUpLeft aria-hidden />
              Step Out
            </Button>
            <Button variant="outline" size="sm" onClick={actions.reset} disabled={state.loading}>
              <RotateCcw aria-hidden />
              Reset
            </Button>
            <ToolbarSeparator />
            <ToggleGroup
              label="Emulation speed"
              options={SPEED_OPTIONS}
              value={state.speedPreset}
              onChange={(val) => actions.setSpeedPreset(val as SpeedPreset)}
              size="sm"
            />
            <ToolbarSeparator />
            <Switch label="Sound" on={state.soundEnabled} onChange={actions.setSoundEnabled} />
            <Switch
              label="Break on error"
              on={state.breakOnError}
              onChange={actions.setBreakOnError}
            />
            <ToolbarSeparator />
            <ToggleGroup
              label="Monitor palette"
              options={PALETTE_OPTIONS}
              value={state.palette}
              onChange={(val) => actions.setPalette(val as PaletteMode)}
              size="sm"
            />
          </Toolbar>
        </div>
      </div>

      <main className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4">
        {errorMessage && (
          <Alert tone="danger" title="Execution error">
            {errorMessage}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(360px,1.05fr)_minmax(420px,1fr)]">
          <CpcScreenPanel
            canvasRef={canvasRef}
            containerRef={screenContainerRef}
            variant={state.variant}
            currentLine={state.currentLine}
            telemetry={state.telemetry}
            onPressKey={actions.pressKey}
          />

          <div className="flex min-w-0 flex-col gap-4">
            <BasicCodeViewer
              source={state.source}
              currentLine={state.currentLine}
              debugState={state.debugState}
              hasError={Boolean(state.lastError)}
              breakpoints={state.breakpoints}
              focusLine={focusLine}
              onToggleBreakpoint={actions.toggleBreakpoint}
              onAddBreakpoint={actions.addBreakpoint}
            />

            <DebuggerSidebar
              variant={state.variant}
              variables={state.variables}
              callStack={state.callStack}
              breakpoints={state.breakpoints}
              consoleLines={state.consoleLines}
              memoryBytes={state.memoryBytes}
              onJumpToLine={(line) => {
                setFocusLine(null);
                window.setTimeout(() => setFocusLine(line), 0);
              }}
              onAddBreakpoint={actions.addBreakpoint}
              onToggleBreakpointEnabled={actions.setBreakpointEnabled}
              onRemoveBreakpoint={actions.removeBreakpoint}
              onClearBreakpoints={actions.clearBreakpoints}
              onRunConsoleCommand={actions.runConsoleCommand}
              onRefreshMemory={actions.refreshMemory}
              onSelectVariant={actions.selectVariant}
            />
          </div>
        </div>

        <footer className="border-t border-border pt-3">
          <CommandLegend commands={commands} />
        </footer>
      </main>
    </div>
  );
}
