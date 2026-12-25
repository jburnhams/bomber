import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { BasicSession } from 'cpclocots';
import {
  BOMBER_VARIANTS,
  DEFAULT_VARIANT_ID,
  decodeBasicVariables,
  extractBomberTelemetry,
  formatBasicVarName,
  formatVarValue,
  getVariant,
  getVariantAssetUrl,
} from '@/src/programs/bomberVariants';

describe('bomberVariants', () => {
  it('defaults to the English enhanced BOMBER.BAS variant', () => {
    expect(DEFAULT_VARIANT_ID).toBe('bomber-en');
    const v = getVariant(DEFAULT_VARIANT_ID);
    expect(v.fileName).toBe('BOMBER.BAS');
    expect(v.language).toBe('English');
    expect(getVariantAssetUrl(v)).toMatch(/BOMBER\.BAS$/);
    expect(BOMBER_VARIANTS).toHaveLength(3);
  });

  it('decodes the Spanish AMSDOS binary public/BOMBARD.BAS cleanly', () => {
    const bombardPath = path.resolve(__dirname, '../../public/BOMBARD.BAS');
    const bytes = new Uint8Array(fs.readFileSync(bombardPath));
    const decoded = BasicSession.decodeProgramBytes(bytes);

    expect(decoded.isTokenized).toBe(true);
    expect(decoded.amsdosName).toBe('BOMBARD.BAS');
    expect(decoded.source).toContain('BOMBARDERO');
    expect(decoded.source).toContain('AMSOFT 1984');
    expect(decoded.source.trim().split('\n')).toHaveLength(70);
  });

  it('formats BASIC variable names and values and tracks changes', () => {
    expect(formatBasicVarName('scoreR')).toBe('score');
    expect(formatBasicVarName('countI')).toBe('count');
    expect(formatBasicVarName('plane$')).toBe('plane$');
    expect(formatBasicVarName('eval_resultR')).toBe('eval.result');

    expect(formatVarValue(42)).toBe('42');
    expect(formatVarValue(3.14159)).toBe('3.14');
    expect(formatVarValue('HI\x0a')).toBe('"HI\\x0a"');
    expect(formatVarValue([1, 2, 3])).toBe('[3]');
    expect(formatVarValue(undefined)).toBe('—');
    expect(formatVarValue(null)).toBe('—');
    expect(formatVarValue({ k: 1 })).toBe('[object Object]');
    expect(getVariant('unknown' as never)).toBe(BOMBER_VARIANTS[0]);

    const decoded = decodeBasicVariables(
      { scoreR: 100, xR: 5, plane$: 'AB' },
      { scoreR: 95, xR: 5, plane$: 'AB' },
    );
    const byName = Object.fromEntries(decoded.map((d) => [d.name, d]));
    expect(byName.score?.changed).toBe(true);
    expect(byName.x?.changed).toBe(false);
    expect(byName.plane$?.displayValue).toBe('"AB"');
  });

  it('extracts Bomber telemetry for both English and Spanish variable names', () => {
    const enTelemetry = extractBomberTelemetry(
      { scoreR: 250, hiscoreR: 500, xR: 4, yR: 2, aR: 4, bR: 8, dropR: 1, skillR: 12, rateR: 40, bombR: 0, crashR: 0 },
      getVariant('bomber-en'),
    );
    expect(enTelemetry).toEqual({
      score: 250,
      hiscore: 500,
      planeX: 4,
      planeY: 2,
      bombX: 4,
      bombY: 8,
      drop: 1,
      skill: 12,
      rate: 40,
      bombHit: 0,
      crashHit: 0,
    });

    const esTelemetry = extractBomberTelemetry(
      { puntosR: 75, maximoR: 100, xR: 6, yR: 3, aR: 6, bR: 9, caeR: 1, nivelR: 10, velR: 20, bombaR: 1, choqueR: 0 },
      getVariant('bombard-es'),
    );
    expect(esTelemetry.score).toBe(75);
    expect(esTelemetry.hiscore).toBe(100);
    expect(esTelemetry.drop).toBe(1);
    expect(esTelemetry.skill).toBe(10);
    expect(esTelemetry.rate).toBe(20);
    expect(esTelemetry.bombHit).toBe(1);

    const invalidTelemetry = extractBomberTelemetry(
      { scoreR: Number.NaN, xR: 'bad' },
      getVariant('bomber-en'),
    );
    expect(invalidTelemetry.score).toBeNull();
    expect(invalidTelemetry.planeX).toBeNull();
  });
});
