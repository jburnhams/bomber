import { useRef } from 'react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { ThemeProvider, type ConsoleLine } from 'strata-react';
import type { Breakpoint, StackFrame } from 'cpclocots';
import { BasicCodeViewer } from '@/src/components/BasicCodeViewer';
import { CpcScreenPanel } from '@/src/components/CpcScreenPanel';
import { DebuggerSidebar } from '@/src/components/DebuggerSidebar';
import { getVariant, type BomberTelemetry, type DecodedVariable } from '@/src/programs/bomberVariants';

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={['/']}>{ui}</MemoryRouter>
    </ThemeProvider>,
  );
}

function CpcScreenPanelHarness({
  telemetry,
  currentLine,
  onPressKey,
}: {
  telemetry: BomberTelemetry;
  currentLine: number | string;
  onPressKey: (key: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  return (
    <CpcScreenPanel
      canvasRef={canvasRef}
      containerRef={containerRef}
      variant={getVariant('bomber-en')}
      currentLine={currentLine}
      telemetry={telemetry}
      onPressKey={onPressKey}
    />
  );
}

describe('CpcScreenPanel', () => {
  it('renders populated telemetry and dispatches keypad keys', async () => {
    const user = userEvent.setup();
    const onPressKey = vi.fn();
    renderWithProviders(
      <CpcScreenPanelHarness
        currentLine={360}
        onPressKey={onPressKey}
        telemetry={{
          score: 120,
          hiscore: 500,
          planeX: 4,
          planeY: 2,
          bombX: 4,
          bombY: 8,
          drop: 1,
          skill: 3,
          rate: 50,
          bombHit: 0,
          crashHit: 0,
        }}
      />,
    );

    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('500')).toBeInTheDocument();
    expect(screen.getByText('4, 2')).toBeInTheDocument();
    expect(screen.getByText('4, 8')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
    expect(screen.getByText('360')).toBeInTheDocument();

    const canvas = screen.getByLabelText('Amstrad CPC emulator canvas');
    expect(screen.getByText('Click screen for keys')).toBeInTheDocument();
    await user.click(canvas.parentElement!);
    expect(canvas.parentElement).toHaveFocus();
    expect(screen.getByText('Keyboard active')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Up' }));
    expect(screen.getByText('Click screen for keys')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Down' }));
    await user.click(screen.getByRole('button', { name: 'Space / Drop' }));
    await user.click(screen.getByRole('button', { name: 'Enter' }));
    await user.click(screen.getByRole('button', { name: /Restart \(Space \/ X\)/i }));

    expect(onPressKey.mock.calls.map((c) => c[0])).toEqual(['\x0b', '\x0a', ' ', '\r', ' ']);
  });

  it('renders Ready and dashes when telemetry is empty', () => {
    renderWithProviders(
      <CpcScreenPanelHarness
        currentLine={0}
        onPressKey={vi.fn()}
        telemetry={{
          score: null,
          hiscore: null,
          planeX: null,
          planeY: null,
          bombX: null,
          bombY: null,
          drop: 0,
          skill: null,
          rate: null,
          bombHit: null,
          crashHit: null,
        }}
      />,
    );

    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(5);
  });
});

describe('BasicCodeViewer', () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  const sampleSource = [
    '10 REM test comment',
    "20 ' apostrophe note",
    '30 PRINT "HI":a=&3F',
    '',
    '40 IF a>0 THEN GOTO 30',
  ].join('\n');

  const breakpoints: Breakpoint[] = [
    { id: 1, line: 30, enabled: true, condition: 'bomb>0', hitCount: 2 },
    { id: 2, line: 40, enabled: false, hitCount: 0 },
  ];

  it('highlights active, running, error, and focused lines with breakpoint markers', async () => {
    const user = userEvent.setup();
    const onToggleBreakpoint = vi.fn();
    const onAddBreakpoint = vi.fn();

    const { rerender, container } = renderWithProviders(
      <BasicCodeViewer
        source={sampleSource}
        currentLine="30s0"
        debugState="paused"
        hasError={false}
        breakpoints={breakpoints}
        focusLine={20}
        onToggleBreakpoint={onToggleBreakpoint}
        onAddBreakpoint={onAddBreakpoint}
      />,
    );

    expect(container.querySelector('[data-line="30"]')).toHaveClass('bg-warning-subtle');
    expect(container.querySelector('[data-line="20"]')).toHaveClass('bg-muted');
    expect(screen.getByText('?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove breakpoint at line 30' }));
    expect(onToggleBreakpoint).toHaveBeenCalledWith(30);

    await user.click(screen.getByRole('button', { name: 'Add breakpoint at line 10' }));
    expect(onToggleBreakpoint).toHaveBeenCalledWith(10);

    rerender(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/']}>
          <BasicCodeViewer
            source={sampleSource}
            currentLine={30}
            debugState="running"
            hasError={false}
            breakpoints={breakpoints}
            focusLine={null}
            onToggleBreakpoint={onToggleBreakpoint}
            onAddBreakpoint={onAddBreakpoint}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(container.querySelector('[data-line="30"]')).toHaveClass('bg-info-subtle');

    rerender(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/']}>
          <BasicCodeViewer
            source={sampleSource}
            currentLine={30}
            debugState="paused"
            hasError
            breakpoints={breakpoints}
            focusLine={null}
            onToggleBreakpoint={onToggleBreakpoint}
            onAddBreakpoint={onAddBreakpoint}
          />
        </MemoryRouter>
      </ThemeProvider>,
    );
    expect(container.querySelector('[data-line="30"]')).toHaveClass('bg-danger-subtle');
  });

  it('validates and submits conditional breakpoints', async () => {
    const user = userEvent.setup();
    const onAddBreakpoint = vi.fn();

    renderWithProviders(
      <BasicCodeViewer
        source={sampleSource}
        currentLine={0}
        debugState="idle"
        hasError={false}
        breakpoints={[]}
        focusLine={null}
        onToggleBreakpoint={vi.fn()}
        onAddBreakpoint={onAddBreakpoint}
      />,
    );

    const input = screen.getByPlaceholderText('Line or line if condition');
    await user.type(input, 'not-a-line');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText(/Enter a line number/i)).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, '0');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText(/positive integer/i)).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, '520 if bomb>0{Enter}');
    expect(onAddBreakpoint).toHaveBeenCalledWith(520, 'bomb>0');
    expect(input).toHaveValue('');
  });
});

describe('DebuggerSidebar', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  const variables: DecodedVariable[] = [
    { rawKey: 'scoreR', name: 'score', value: 120, displayValue: '120', changed: true },
    { rawKey: 'xR', name: 'x', value: 4, displayValue: '4', changed: false },
    { rawKey: 'extraR', name: 'extra', value: 9, displayValue: '9', changed: true },
  ];

  const callStack: StackFrame[] = [
    { returnLabel: '20s0', depth: 1 },
    { returnLabel: '100', depth: 2 },
  ];

  const breakpoints: Breakpoint[] = [
    { id: 1, line: 80, enabled: true, condition: 'score>0', hitCount: 3 },
    { id: 2, line: 320, enabled: false, hitCount: 0 },
  ];

  const consoleLines: ConsoleLine[] = [
    { id: 1, level: 'info', text: 'Ready' },
  ];

  it('exercises Inspector, Console, Memory, and Variants tabs with populated state', async () => {
    const user = userEvent.setup();
    const onJumpToLine = vi.fn();
    const onAddBreakpoint = vi.fn();
    const onToggleBreakpointEnabled = vi.fn();
    const onRemoveBreakpoint = vi.fn();
    const onClearBreakpoints = vi.fn();
    const onRunConsoleCommand = vi.fn();
    const onRefreshMemory = vi.fn();
    const onSelectVariant = vi.fn();

    const memoryBytes = new Uint8Array(65536);
    memoryBytes[368] = 65; // 'A'
    memoryBytes[369] = 66; // 'B'
    memoryBytes[370] = 0;

    renderWithProviders(
      <DebuggerSidebar
        variant={getVariant('bomber-en')}
        variables={variables}
        callStack={callStack}
        breakpoints={breakpoints}
        consoleLines={consoleLines}
        memoryBytes={memoryBytes}
        onJumpToLine={onJumpToLine}
        onAddBreakpoint={onAddBreakpoint}
        onToggleBreakpointEnabled={onToggleBreakpointEnabled}
        onRemoveBreakpoint={onRemoveBreakpoint}
        onClearBreakpoints={onClearBreakpoints}
        onRunConsoleCommand={onRunConsoleCommand}
        onRefreshMemory={onRefreshMemory}
        onSelectVariant={onSelectVariant}
      />,
    );

    // Inspector tab
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Line 20s0 \(current\)/i }));
    expect(onJumpToLine).toHaveBeenCalledWith(20);

    await user.click(screen.getByRole('button', { name: /80 if score>0/i }));
    expect(onToggleBreakpointEnabled).toHaveBeenCalledWith(80);

    await user.click(screen.getByRole('button', { name: 'Remove breakpoint at line 80' }));
    expect(onRemoveBreakpoint).toHaveBeenCalledWith(80);

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onClearBreakpoints).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /520: Bomb hit check/i }));
    expect(onAddBreakpoint).toHaveBeenCalledWith(520, 'bomb>0');
    expect(onJumpToLine).toHaveBeenCalledWith(520);

    await user.click(screen.getByRole('button', { name: /All Variables \(3\)/i }));
    expect(screen.getByText('extra')).toBeInTheDocument();

    // Console tab
    await user.click(screen.getByRole('tab', { name: 'Console' }));
    const consoleInput = screen.getByRole('textbox', { name: /Expression or statement/i });
    await user.type(consoleInput, 'PR');
    await user.keyboard('{Tab}');
    await user.clear(consoleInput);
    await user.type(consoleInput, 'score{Enter}');
    expect(onRunConsoleCommand).toHaveBeenCalledWith('score');

    // Memory tab
    await user.click(screen.getByRole('tab', { name: 'Memory' }));
    await user.click(screen.getByRole('radio', { name: '0x0000 Low RAM' }));
    await user.click(screen.getByRole('radio', { name: '0xC000 Screen' }));
    await user.click(screen.getByRole('radio', { name: '0x0170 BASIC' }));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(onRefreshMemory).toHaveBeenCalledTimes(1);

    // Variants tab
    await user.click(screen.getByRole('tab', { name: 'Variants' }));
    const rows = screen.getAllByRole('row');
    const orgRow = rows.find((row) => row.textContent?.includes('BOMB_ORG.BAS'));
    expect(orgRow).toBeDefined();
    await user.click(within(orgRow!).getByRole('button', { name: 'Load' }));
    expect(onSelectVariant).toHaveBeenCalledWith('bomber-org');
  });

  it('renders empty states when variables, call stack, and breakpoints are empty', () => {
    renderWithProviders(
      <DebuggerSidebar
        variant={getVariant('bomber-en')}
        variables={[]}
        callStack={[]}
        breakpoints={[]}
        consoleLines={[]}
        memoryBytes={new Uint8Array(65536)}
        onJumpToLine={vi.fn()}
        onAddBreakpoint={vi.fn()}
        onToggleBreakpointEnabled={vi.fn()}
        onRemoveBreakpoint={vi.fn()}
        onClearBreakpoints={vi.fn()}
        onRunConsoleCommand={vi.fn()}
        onRefreshMemory={vi.fn()}
        onSelectVariant={vi.fn()}
      />,
    );

    expect(screen.getByText(/Run or step the game to populate variables/i)).toBeInTheDocument();
    expect(screen.getByText(/Stack is empty/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });
});
