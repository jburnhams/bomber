import { useEffect, useMemo, useRef, useState } from 'react';
import { BasicLexer, BasicParser, type Breakpoint, type DebugState } from 'cpclocots';
import { Button, Field, Input } from 'strata-react';

interface HighlightedToken {
  text: string;
  className: string;
}

interface ParsedLine {
  lineNumber: number | null;
  raw: string;
  tokens: HighlightedToken[];
}

const parser = new BasicParser({ basicVersion: '1.1' });
const lexer = new BasicLexer({ keywords: parser.getKeywords() });

function tokenClass(type: string): string {
  if (type === 'rem' || type === "'" || type === 'comment') return 'text-muted-foreground italic';
  if (type === 'string' || type === 'ustring') return 'text-tag-2';
  if (type === 'number' || type === 'hexnumber' || type === 'binnumber' || type === 'expnumber') {
    return 'text-tag-4';
  }
  if (type === 'identifier') return 'text-foreground';
  if (/^[a-z]/.test(type)) return 'text-tag-0 font-semibold';
  return 'text-muted-foreground';
}

function tokenizeLine(raw: string): HighlightedToken[] {
  if (!raw.trim()) return [{ text: raw || ' ', className: 'text-foreground' }];
  try {
    lexer.setOptions({ keepWhiteSpace: true });
    const lexed = lexer.lex(raw);
    const pieces: HighlightedToken[] = [];
    for (let i = 0; i < lexed.length; i += 1) {
      const tok = lexed[i]!;
      if (tok.type === '(end)') break;
      const ws = tok.ws ?? '';
      if (ws) {
        pieces.push({ text: ws, className: '' });
      }
      const text = tok.orig ?? tok.value;
      const isLineNum = i === 0 && tok.type === 'number';
      pieces.push({
        text,
        className: isLineNum ? 'text-tag-6 font-semibold' : tokenClass(tok.type),
      });
    }
    return pieces.length > 0 ? pieces : [{ text: raw, className: 'text-foreground' }];
  } catch {
    return [{ text: raw, className: 'text-foreground' }];
  }
}

export interface BasicCodeViewerProps {
  source: string;
  currentLine: number | string;
  debugState: DebugState;
  hasError: boolean;
  breakpoints: readonly Breakpoint[];
  focusLine: number | null;
  onToggleBreakpoint: (line: number) => void;
  onAddBreakpoint: (line: number, condition?: string) => void;
}

export function BasicCodeViewer({
  source,
  currentLine,
  debugState,
  hasError,
  breakpoints,
  focusLine,
  onToggleBreakpoint,
  onAddBreakpoint,
}: BasicCodeViewerProps) {
  const [bpDraft, setBpDraft] = useState('');
  const [bpError, setBpError] = useState<string | undefined>(undefined);
  const rowRefs = useRef(new Map<number, HTMLDivElement>());

  const numericCurrentLine = useMemo(() => {
    if (typeof currentLine === 'number') return currentLine;
    const match = String(currentLine).match(/^(\d+)/);
    return match ? Number(match[1]) : null;
  }, [currentLine]);

  const parsedLines = useMemo<ParsedLine[]>(() => {
    const rawLines = source.replace(/\r\n/g, '\n').split('\n');
    return rawLines.map((raw) => {
      const match = raw.match(/^\s*(\d+)/);
      return {
        lineNumber: match ? Number(match[1]) : null,
        raw,
        tokens: tokenizeLine(raw),
      };
    });
  }, [source]);

  const bpMap = useMemo(() => {
    const map = new Map<number, Breakpoint>();
    for (const bp of breakpoints) map.set(bp.line, bp);
    return map;
  }, [breakpoints]);

  useEffect(() => {
    if (numericCurrentLine === null || debugState === 'idle') return;
    rowRefs.current.get(numericCurrentLine)?.scrollIntoView?.({ block: 'nearest' });
  }, [debugState, numericCurrentLine]);

  useEffect(() => {
    if (focusLine === null) return;
    rowRefs.current.get(focusLine)?.scrollIntoView?.({ block: 'center' });
  }, [focusLine]);

  const submitBreakpoint = () => {
    const trimmed = bpDraft.trim();
    const match = trimmed.match(/^(\d+)(?:\s+(?:if\s+)?(.+))?$/i);
    if (!match) {
      setBpError('Enter a line number, optionally followed by "if <condition>".');
      return;
    }
    const line = Number(match[1]);
    const condition = match[2]?.trim() || undefined;
    if (!Number.isInteger(line) || line <= 0) {
      setBpError('Line number must be a positive integer.');
      return;
    }
    setBpError(undefined);
    onAddBreakpoint(line, condition);
    setBpDraft('');
  };

  return (
    <section
      aria-label="BASIC source code"
      className="flex min-h-0 flex-col overflow-hidden rounded-surface border border-border bg-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <h2 className="type-subheading text-foreground">BASIC Listing</h2>
          <span className="type-caption text-muted-foreground tabular-nums">
            {parsedLines.length} lines
          </span>
        </div>
        <span className="type-caption text-muted-foreground">
          Click a line gutter to toggle breakpoints
        </span>
      </div>

      <div className="max-h-96 min-h-56 overflow-auto bg-surface-sunken font-mono type-body-sm">
        {parsedLines.map((line, idx) => {
          const isActive =
            debugState !== 'idle' &&
            line.lineNumber !== null &&
            line.lineNumber === numericCurrentLine;
          const isFocused = focusLine !== null && line.lineNumber === focusLine;
          const bp = line.lineNumber !== null ? bpMap.get(line.lineNumber) : undefined;

          let rowBg = '';
          if (isActive) {
            rowBg = hasError
              ? 'bg-danger-subtle'
              : debugState === 'running'
                ? 'bg-info-subtle'
                : 'bg-warning-subtle';
          } else if (isFocused) {
            rowBg = 'bg-muted';
          }

          return (
            <div
              key={line.lineNumber ?? `empty-${idx}`}
              ref={(el) => {
                if (line.lineNumber !== null) {
                  if (el) rowRefs.current.set(line.lineNumber, el);
                  else rowRefs.current.delete(line.lineNumber);
                }
              }}
              data-line={line.lineNumber ?? undefined}
              data-active={isActive ? 'true' : undefined}
              className={`grid grid-cols-[2.75rem_minmax(0,1fr)] items-start border-b border-border/40 px-1 py-0.5 ${rowBg}`}
            >
              <button
                type="button"
                disabled={line.lineNumber === null}
                aria-label={
                  line.lineNumber !== null
                    ? `${bp ? 'Remove' : 'Add'} breakpoint at line ${line.lineNumber}`
                    : 'No line number'
                }
                aria-pressed={Boolean(bp?.enabled)}
                onClick={() => {
                  if (line.lineNumber !== null) onToggleBreakpoint(line.lineNumber);
                }}
                className="flex h-full items-center justify-center gap-1 rounded-control px-1 py-0.5 text-muted-foreground hover:bg-muted disabled:pointer-events-none"
              >
                <span
                  aria-hidden
                  className={
                    bp
                      ? bp.enabled
                        ? 'inline-block size-2.5 rounded-pill bg-danger'
                        : 'inline-block size-2.5 rounded-pill border border-danger'
                      : 'inline-block size-2.5 rounded-pill border border-transparent hover:border-muted-foreground'
                  }
                />
                {bp?.condition && (
                  <span aria-hidden className="type-caption text-warning">
                    ?
                  </span>
                )}
              </button>
              <pre className="m-0 overflow-x-visible whitespace-pre px-2 py-0.5 text-foreground">
                {line.tokens.map((tok, tIdx) => (
                  <span key={tIdx} className={tok.className}>
                    {tok.text}
                  </span>
                ))}
              </pre>
            </div>
          );
        })}
      </div>

      <div className="border-t border-border p-3">
        <Field
          label="Add breakpoint"
          error={bpError}
          hint="Example: 520 if bomb>0"
          action={
            <Button variant="outline" size="sm" onClick={submitBreakpoint}>
              Add
            </Button>
          }
        >
          <Input
            value={bpDraft}
            onChange={(e) => setBpDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitBreakpoint();
              }
            }}
            placeholder="Line or line if condition"
            className="font-mono"
          />
        </Field>
      </div>
    </section>
  );
}
