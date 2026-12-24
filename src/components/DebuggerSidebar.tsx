import { useMemo, useState } from 'react';
import type { Breakpoint, StackFrame } from 'cpclocots';
import { RefreshCw, Trash2 } from 'lucide-react';
import {
  Button,
  ByteView,
  Console,
  EmptyState,
  Inspector,
  InspectorSection,
  PropertyList,
  Status,
  Tabs,
  ToggleGroup,
  type ByteRange,
  type ConsoleLine,
  type Property,
  type TabItem,
} from 'strata-react';
import {
  BOMBER_VARIANTS,
  type BomberVariant,
  type BomberVariantId,
  type DecodedVariable,
} from '../programs/bomberVariants';

const TAB_ITEMS: TabItem[] = [
  { value: 'inspect', label: 'Inspector' },
  { value: 'console', label: 'Console' },
  { value: 'memory', label: 'Memory' },
  { value: 'compare', label: 'Variants' },
];

const MEMORY_REGIONS = [
  { value: '0', label: '0x0000 Low RAM' },
  { value: '368', label: '0x0170 BASIC' },
  { value: '49152', label: '0xC000 Screen' },
];

export interface DebuggerSidebarProps {
  variant: BomberVariant;
  variables: readonly DecodedVariable[];
  callStack: readonly StackFrame[];
  breakpoints: readonly Breakpoint[];
  consoleLines: readonly ConsoleLine[];
  memoryBytes: Uint8Array;
  onJumpToLine: (line: number) => void;
  onAddBreakpoint: (line: number, condition?: string) => void;
  onToggleBreakpointEnabled: (line: number) => void;
  onRemoveBreakpoint: (line: number) => void;
  onClearBreakpoints: () => void;
  onRunConsoleCommand: (cmd: string) => void;
  onRefreshMemory: () => void;
  onSelectVariant: (id: BomberVariantId) => void;
}

export function DebuggerSidebar({
  variant,
  variables,
  callStack,
  breakpoints,
  consoleLines,
  memoryBytes,
  onJumpToLine,
  onAddBreakpoint,
  onToggleBreakpointEnabled,
  onRemoveBreakpoint,
  onClearBreakpoints,
  onRunConsoleCommand,
  onRefreshMemory,
  onSelectVariant,
}: DebuggerSidebarProps) {
  const [regionStart, setRegionStart] = useState('368');
  const [selectedBytes, setSelectedBytes] = useState<ByteRange | null>(null);

  const memoryOffset = Number(regionStart) || 0;
  const memorySlice = useMemo(() => {
    const length = Math.min(4096, Math.max(0, memoryBytes.length - memoryOffset));
    return memoryBytes.subarray(memoryOffset, memoryOffset + length);
  }, [memoryBytes, memoryOffset]);

  const variableProps = useMemo<Property[]>(() => {
    return variables.map((v) => ({
      term: v.name,
      value: v.changed ? (
        <span className="font-mono font-semibold text-warning">{v.displayValue}</span>
      ) : (
        <span className="font-mono">{v.displayValue}</span>
      ),
    }));
  }, [variables]);

  const keyVarNames = useMemo(
    () =>
      new Set([
        'x',
        'y',
        'a',
        'b',
        variant.keyMap.score,
        variant.keyMap.hiscore,
        variant.keyMap.drop,
        variant.keyMap.skill,
        variant.keyMap.rate,
        variant.keyMap.bomb,
        variant.keyMap.crash,
      ]),
    [variant],
  );

  const keyVarProps = useMemo<Property[]>(
    () =>
      variables
        .filter((v) => keyVarNames.has(v.name.toLowerCase()))
        .map((v) => ({
          term: v.name,
          value: v.changed ? (
            <span className="font-mono font-semibold text-warning">{v.displayValue}</span>
          ) : (
            <span className="font-mono">{v.displayValue}</span>
          ),
        })),
    [keyVarNames, variables],
  );

  const selectedReadout = useMemo(() => {
    if (!selectedBytes || selectedBytes.start >= memorySlice.length) return null;
    const b0 = memorySlice[selectedBytes.start] ?? 0;
    const b1 = memorySlice[selectedBytes.start + 1] ?? 0;
    const addr = (memoryOffset + selectedBytes.start) & 0xffff;
    return `0x${addr.toString(16).toUpperCase().padStart(4, '0')}: uint8=${b0} (0x${b0
      .toString(16)
      .toUpperCase()
      .padStart(2, '0')}), uint16le=${b0 | (b1 << 8)}, ascii=${
      b0 >= 32 && b0 <= 126 ? `'${String.fromCharCode(b0)}'` : '·'
    }`;
  }, [memoryOffset, memorySlice, selectedBytes]);

  const completeConsole = useMemo(() => {
    const keywords = [
      'PRINT',
      'LET',
      'PEEK(',
      'POKE',
      'TEST(',
      'INK',
      'PEN',
      'PAPER',
      'LOCATE',
      'SOUND',
      'CLS',
    ];
    const varNames = variables.map((v) => v.name);
    const candidates = [...varNames, ...keywords];
    return (text: string) => {
      const upper = text.toUpperCase();
      return candidates.filter((c) => c.toUpperCase().startsWith(upper)).slice(0, 12);
    };
  }, [variables]);

  return (
    <section className="rounded-surface border border-border bg-surface p-3">
      <Tabs param="panel" items={TAB_ITEMS} label="Debugger panels">
        {(tab) => {
          if (tab === 'inspect') {
            return (
              <Inspector
                title={variant.fileName}
                kind={`${variant.language} · ${variant.format}`}
                storageKey="bomber-inspector"
                empty={<EmptyState title="No program loaded">Select a Bomber variant to inspect.</EmptyState>}
              >
                <InspectorSection id="bomber-vars" title="Bomber State" defaultOpen>
                  {keyVarProps.length > 0 ? (
                    <PropertyList items={keyVarProps} label="Bomber game variables" />
                  ) : (
                    <p className="type-body-sm text-muted-foreground">
                      Run or step the game to populate variables.
                    </p>
                  )}
                </InspectorSection>

                <InspectorSection id="call-stack" title={`Call Stack (${callStack.length})`} defaultOpen>
                  {callStack.length === 0 ? (
                    <p className="type-body-sm text-muted-foreground">Stack is empty.</p>
                  ) : (
                    <ol className="flex flex-col gap-1">
                      {callStack.map((frame, index) => {
                        const match = String(frame.returnLabel).match(/^(\d+)/);
                        const numLine = match ? Number(match[1]) : null;
                        return (
                          <li key={`${frame.returnLabel}-${frame.depth}-${index}`}>
                            <button
                              type="button"
                              onClick={() => {
                                if (numLine !== null) onJumpToLine(numLine);
                              }}
                              className="flex w-full items-center justify-between rounded-control px-2 py-1 text-left font-mono type-body-sm text-foreground hover:bg-muted"
                            >
                              <span>
                                {index === 0 ? `Line ${frame.returnLabel} (current)` : `Return → ${frame.returnLabel}`}
                              </span>
                              <span className="type-caption text-muted-foreground">
                                d={frame.depth}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </InspectorSection>

                <InspectorSection
                  id="breakpoints"
                  title={`Breakpoints (${breakpoints.length})`}
                  defaultOpen
                  actions={
                    breakpoints.length > 0 ? (
                      <Button variant="ghost" size="sm" onClick={onClearBreakpoints}>
                        Clear
                      </Button>
                    ) : undefined
                  }
                >
                  <div className="flex flex-col gap-2">
                    {breakpoints.length > 0 && (
                      <ul className="flex flex-col gap-1">
                        {breakpoints.map((bp) => (
                          <li
                            key={bp.id}
                            className="flex items-center justify-between gap-2 rounded-control border border-border px-2 py-1"
                          >
                            <button
                              type="button"
                              onClick={() => onToggleBreakpointEnabled(bp.line)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left font-mono type-body-sm text-foreground"
                            >
                              <Status tone={bp.enabled ? 'danger' : 'neutral'}>
                                {bp.enabled ? 'On' : 'Off'}
                              </Status>
                              <span className="truncate">
                                {bp.line}
                                {bp.condition ? ` if ${bp.condition}` : ''}
                              </span>
                            </button>
                            <div className="flex items-center gap-1">
                              <span className="type-caption text-muted-foreground tabular-nums">
                                {bp.hitCount ?? 0}×
                              </span>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Remove breakpoint at line ${bp.line}`}
                                onClick={() => onRemoveBreakpoint(bp.line)}
                              >
                                <Trash2 aria-hidden />
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div>
                      <p className="mb-1.5 type-caption text-muted-foreground">
                        Suggested Bomber breakpoints
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {variant.suggestedBreakpoints.map((preset) => (
                          <Button
                            key={`${preset.line}-${preset.condition ?? ''}`}
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              onAddBreakpoint(preset.line, preset.condition);
                              onJumpToLine(preset.line);
                            }}
                          >
                            {preset.line}: {preset.label}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                </InspectorSection>

                <InspectorSection
                  id="all-vars"
                  title={`All Variables (${variables.length})`}
                  defaultOpen={false}
                >
                  {variableProps.length > 0 ? (
                    <PropertyList items={variableProps} label="All VM variables" />
                  ) : (
                    <p className="type-body-sm text-muted-foreground">No variables allocated yet.</p>
                  )}
                </InspectorSection>
              </Inspector>
            );
          }

          if (tab === 'console') {
            return (
              <Console
                label="BASIC debugger console"
                commandLabel="Expression or statement"
                lines={consoleLines}
                onCommand={onRunConsoleCommand}
                complete={completeConsole}
                historyKey="bomber-basic-repl"
                height={320}
              />
            );
          }

          if (tab === 'memory') {
            return (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ToggleGroup
                    label="Memory region"
                    value={regionStart}
                    onChange={setRegionStart}
                    options={MEMORY_REGIONS}
                    size="sm"
                  />
                  <Button variant="outline" size="sm" onClick={onRefreshMemory}>
                    <RefreshCw aria-hidden />
                    Refresh
                  </Button>
                </div>

                <ByteView
                  bytes={memorySlice}
                  offset={memoryOffset}
                  label={`CPC RAM starting at 0x${memoryOffset.toString(16).toUpperCase().padStart(4, '0')}`}
                  height={320}
                  onSelectionChange={setSelectedBytes}
                />

                {selectedReadout && (
                  <p className="font-mono type-caption text-muted-foreground tabular-nums">
                    {selectedReadout}
                  </p>
                )}
              </div>
            );
          }

          return (
            <div className="flex flex-col gap-3">
              <p className="type-body-sm text-muted-foreground">
                All three files are variants of Dave Town’s 1984 Amsoft game for the Amstrad CPC.
                Switch live between them to compare source code, palettes, controls, and AMSDOS
                detokenization.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left type-body-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3 font-semibold">Variant</th>
                      <th className="py-2 pr-3 font-semibold">Format</th>
                      <th className="py-2 pr-3 font-semibold">Menus &amp; Restart</th>
                      <th className="py-2 pr-3 font-semibold">Palette &amp; Disk</th>
                      <th className="py-2 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BOMBER_VARIANTS.map((item) => {
                      const active = item.id === variant.id;
                      return (
                        <tr key={item.id} className="border-b border-border align-top">
                          <td className="py-2 pr-3">
                            <div className="font-mono font-semibold text-foreground">
                              {item.fileName}
                            </div>
                            <div className="type-caption text-muted-foreground">
                              {item.language} · {item.linesLabel}
                            </div>
                          </td>
                          <td className="py-2 pr-3 text-foreground">{item.format}</td>
                          <td className="py-2 pr-3 text-muted-foreground">
                            {item.menuInput}. Restart: <span className="font-mono">{item.restartLabel}</span>
                          </td>
                          <td className="py-2 pr-3 text-muted-foreground">
                            <div>{item.paletteNote}</div>
                            <div>{item.storageNote}</div>
                          </td>
                          <td className="py-2">
                            {active ? (
                              <Status tone="success">Active</Status>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onSelectVariant(item.id)}
                              >
                                Load
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col gap-1 border-t border-border pt-3 type-body-sm text-muted-foreground">
                {variant.differences.map((diff) => (
                  <li key={diff}>• {diff}</li>
                ))}
              </ul>
            </div>
          );
        }}
      </Tabs>
    </section>
  );
}
