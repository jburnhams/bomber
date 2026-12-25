import { useState } from 'react';
import { ArrowDown, ArrowUp, Bomb, CornerDownLeft, RotateCcw } from 'lucide-react';
import { Button, Metric, MetricStrip, Status } from 'strata-react';
import type { BomberTelemetry, BomberVariant } from '../programs/bomberVariants';

export interface CpcScreenPanelProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  variant: BomberVariant;
  currentLine: number | string;
  telemetry: BomberTelemetry;
  onPressKey: (key: string) => void;
}

export function CpcScreenPanel({
  canvasRef,
  containerRef,
  variant,
  currentLine,
  telemetry,
  onPressKey,
}: CpcScreenPanelProps) {
  const [screenFocused, setScreenFocused] = useState(false);
  const formatNum = (val: number | null) => (val === null ? '—' : String(val));
  const coords = (x: number | null, y: number | null) =>
    x === null || y === null ? '—' : `${x}, ${y}`;

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Amstrad CPC monitor"
        className="overflow-hidden rounded-surface border border-border bg-surface"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="type-subheading text-foreground">Amstrad CPC 6128</h2>
            <Status tone={screenFocused ? 'success' : 'neutral'}>
              {screenFocused ? 'Keyboard active' : 'Click screen for keys'}
            </Status>
          </div>
          <span className="type-caption text-muted-foreground">{variant.menuInput}</span>
        </div>

        <div
          ref={containerRef}
          tabIndex={0}
          onClick={() => containerRef.current?.focus()}
          onFocus={() => setScreenFocused(true)}
          onBlur={() => setScreenFocused(false)}
          className={`relative flex aspect-[8/5] w-full items-center justify-center bg-surface-sunken outline-none focus-visible:outline-2 focus-visible:outline-ring ${
            screenFocused ? 'ring-2 ring-inset ring-ring' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            width={640}
            height={400}
            aria-label="Amstrad CPC emulator canvas"
            className="h-full w-full object-contain [image-rendering:pixelated]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
          <Button variant="outline" size="sm" onClick={() => onPressKey('\x0b')}>
            <ArrowUp aria-hidden />
            Up
          </Button>
          <Button variant="outline" size="sm" onClick={() => onPressKey('\x0a')}>
            <ArrowDown aria-hidden />
            Down
          </Button>
          <Button variant="outline" size="sm" onClick={() => onPressKey(' ')}>
            <Bomb aria-hidden />
            Space / Drop
          </Button>
          <Button variant="outline" size="sm" onClick={() => onPressKey('\r')}>
            <CornerDownLeft aria-hidden />
            Enter
          </Button>
          <Button variant="outline" size="sm" onClick={() => onPressKey(variant.restartKey)}>
            <RotateCcw aria-hidden />
            Restart ({variant.restartLabel})
          </Button>
        </div>
      </section>

      <MetricStrip label="Bomber telemetry">
        <Metric label="Score" value={formatNum(telemetry.score)} />
        <Metric label="Hi-Score" value={formatNum(telemetry.hiscore)} />
        <Metric label="Plane (x, y)" value={coords(telemetry.planeX, telemetry.planeY)} />
        <Metric
          label="Bomb (a, b)"
          value={telemetry.drop ? coords(telemetry.bombX, telemetry.bombY) : 'Ready'}
        />
        <Metric label="Skill" value={formatNum(telemetry.skill)} />
        <Metric label="Speed" value={formatNum(telemetry.rate)} />
        <Metric label="Line" value={String(currentLine)} />
      </MetricStrip>
    </div>
  );
}
