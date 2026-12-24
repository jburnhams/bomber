export type BomberVariantId = 'bomber-en' | 'bomber-org' | 'bombard-es';

export interface SuggestedBreakpoint {
  line: number;
  label: string;
  condition?: string;
}

export interface BomberVariant {
  id: BomberVariantId;
  fileName: string;
  label: string;
  shortLabel: string;
  language: 'English' | 'Spanish';
  format: 'ASCII' | 'AMSDOS Binary (tokenized)';
  linesLabel: string;
  menuInput: string;
  restartKey: string;
  restartLabel: string;
  paletteNote: string;
  storageNote: string;
  summary: string;
  differences: readonly string[];
  suggestedBreakpoints: readonly SuggestedBreakpoint[];
  keyMap: {
    score: string;
    hiscore: string;
    drop: string;
    skill: string;
    rate: string;
    bomb: string;
    crash: string;
  };
}

export const BOMBER_VARIANTS: readonly BomberVariant[] = [
  {
    id: 'bomber-en',
    fileName: 'BOMBER.BAS',
    label: 'BOMBER.BAS — English (Enhanced)',
    shortLabel: 'BOMBER.BAS (EN)',
    language: 'English',
    format: 'ASCII',
    linesLabel: '84 lines',
    menuInput: 'Up/Down arrows or joystick, Space/X confirm, Enter to type',
    restartKey: ' ',
    restartLabel: 'Space / X',
    paletteNote: 'Full 16 inks (INK 0–15)',
    storageNote: 'Saves high score to bomber.bak (ON ERROR GOTO 80)',
    summary:
      'Enhanced English Locomotive BASIC version of Dave Town’s 1984 game with arrow/joystick menus and persistent high score storage.',
    differences: [
      'Adds arrow/joystick menus with Space/X confirm and optional Enter INPUT.',
      'Supports Space or X to drop bombs and restart after collision.',
      'Persists high score using OPENIN/OPENOUT "bomber.bak" guarded by ON ERROR GOTO 80.',
      'Sets full 16-ink Mode 0 palette (INK 0–15) and clean explosion glyphs CHR$(238)+CHR$(188).',
    ],
    suggestedBreakpoints: [
      { line: 80, label: 'Menu start (post ON ERROR)' },
      { line: 320, label: 'Draw city skyline' },
      { line: 360, label: 'Main game loop tick' },
      { line: 480, label: 'Read fire key (INKEY$)' },
      { line: 500, label: 'Advance falling bomb' },
      { line: 520, label: 'Bomb hit check', condition: 'bomb>0' },
      { line: 640, label: 'Plane collision' },
      { line: 720, label: 'Building explosion' },
      { line: 770, label: 'Save high score' },
    ],
    keyMap: {
      score: 'score',
      hiscore: 'hiscore',
      drop: 'drop',
      skill: 'skill',
      rate: 'rate',
      bomb: 'bomb',
      crash: 'crash',
    },
  },
  {
    id: 'bomber-org',
    fileName: 'BOMB_ORG.BAS',
    label: 'BOMB_ORG.BAS — English (1984 Original)',
    shortLabel: 'BOMB_ORG.BAS (EN)',
    language: 'English',
    format: 'ASCII',
    linesLabel: '57 lines',
    menuInput: 'Text INPUT prompts (type 0–5 then Enter, 0–100 then Enter)',
    restartKey: 'R',
    restartLabel: 'R',
    paletteNote: 'Full 16 inks (INK 0–15)',
    storageNote: 'In-memory high score only (no disk I/O)',
    summary:
      'Original 1984 English Amsoft listing using classic INPUT prompts, Space to bomb, and R to restart.',
    differences: [
      'Uses direct INPUT prompts for Skill (0–5) and Speed (0–100).',
      'No disk I/O — high score stays in memory only.',
      'Uses R to restart after crashing.',
      'Original SYMBOL 241 bitmap (byte 6 = &3F) and full 16-ink palette.',
    ],
    suggestedBreakpoints: [
      { line: 70, label: 'Skill INPUT prompt' },
      { line: 130, label: 'Draw city skyline' },
      { line: 170, label: 'Main game loop tick' },
      { line: 310, label: 'Advance falling bomb' },
      { line: 330, label: 'Bomb hit check', condition: 'bomb>0' },
      { line: 450, label: 'Plane collision' },
      { line: 530, label: 'Building explosion' },
    ],
    keyMap: {
      score: 'score',
      hiscore: 'hiscore',
      drop: 'drop',
      skill: 'skill',
      rate: 'rate',
      bomb: 'bomb',
      crash: 'crash',
    },
  },
  {
    id: 'bombard-es',
    fileName: 'BOMBARD.BAS',
    label: 'BOMBARD.BAS — Spanish (1984 Amsoft Binary)',
    shortLabel: 'BOMBARD.BAS (ES)',
    language: 'Spanish',
    format: 'AMSDOS Binary (tokenized)',
    linesLabel: '70 lines (detokenized)',
    menuInput: 'Text INPUT prompts (Spanish)',
    restartKey: 'V',
    restartLabel: 'V',
    paletteNote: 'Stops at INK 12 (missing INK 13–15)',
    storageNote: 'In-memory high score only (no disk I/O)',
    summary:
      'Authentic 3,456-byte AMSDOS-headered tokenized Spanish Amsoft 1984 release ("BOMBARDERO, por Dave Town"), detokenized live by cpclocots.',
    differences: [
      'Stored as tokenized AMSDOS binary (valid checksum) and decoded live in the browser.',
      'Line 40 stops at INK 12,12 (omitting INK 13–15).',
      'SYMBOL 241 byte 6 is &EF instead of &3F; explosions use CHR$(253)+CHR$(238).',
      'Uses V to restart; instructions mistranslate "unlimited" as "numero limitado de bombas".',
    ],
    suggestedBreakpoints: [
      { line: 90, label: 'Nivel INPUT prompt' },
      { line: 170, label: 'Draw city skyline' },
      { line: 230, label: 'Main game loop tick' },
      { line: 390, label: 'Advance falling bomb' },
      { line: 410, label: 'Bomba hit check', condition: 'bomba>0' },
      { line: 570, label: 'Plane collision' },
      { line: 670, label: 'Building explosion' },
    ],
    keyMap: {
      score: 'puntos',
      hiscore: 'maximo',
      drop: 'cae',
      skill: 'nivel',
      rate: 'vel',
      bomb: 'bomba',
      crash: 'choque',
    },
  },
];

export const DEFAULT_VARIANT_ID: BomberVariantId = 'bomber-en';

export function getVariant(id: BomberVariantId): BomberVariant {
  return BOMBER_VARIANTS.find((v) => v.id === id) ?? BOMBER_VARIANTS[0]!;
}

export function getVariantAssetUrl(variant: BomberVariant): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${variant.fileName}`;
}

/** Convert CpcVm internal variable names (e.g. `xR`, `scoreR`, `plane$`) to readable BASIC names. */
export function formatBasicVarName(rawKey: string): string {
  if (rawKey.endsWith('R') || rawKey.endsWith('I')) {
    return rawKey.slice(0, -1).replace(/_/g, '.');
  }
  return rawKey.replace(/_/g, '.');
}

export interface DecodedVariable {
  rawKey: string;
  name: string;
  value: unknown;
  displayValue: string;
  changed: boolean;
}

export function formatVarValue(value: unknown): string {
  if (value === undefined || value === null) return '—';
  if (typeof value === 'string') {
    const escaped = Array.from(value, (ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code > 126 ? `\\x${code.toString(16).padStart(2, '0')}` : ch;
    }).join('');
    return `"${escaped}"`;
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  if (Array.isArray(value)) {
    return `[${value.length}]`;
  }
  return String(value);
}

export function decodeBasicVariables(
  rawVars: Record<string, unknown>,
  previousRawVars: Record<string, unknown> = {},
): DecodedVariable[] {
  return Object.keys(rawVars)
    .sort((a, b) => formatBasicVarName(a).localeCompare(formatBasicVarName(b)))
    .map((rawKey) => {
      const value = rawVars[rawKey];
      const prev = previousRawVars[rawKey];
      return {
        rawKey,
        name: formatBasicVarName(rawKey),
        value,
        displayValue: formatVarValue(value),
        changed: Object.keys(previousRawVars).length > 0 && !Object.is(prev, value),
      };
    });
}

export interface BomberTelemetry {
  score: number | null;
  hiscore: number | null;
  planeX: number | null;
  planeY: number | null;
  bombX: number | null;
  bombY: number | null;
  drop: number | null;
  skill: number | null;
  rate: number | null;
  bombHit: number | null;
  crashHit: number | null;
}

function readNum(byName: Map<string, unknown>, name: string): number | null {
  const val = byName.get(name);
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

export function extractBomberTelemetry(
  rawVars: Record<string, unknown>,
  variant: BomberVariant,
): BomberTelemetry {
  const byName = new Map<string, unknown>();
  for (const [rawKey, value] of Object.entries(rawVars)) {
    byName.set(formatBasicVarName(rawKey).toLowerCase(), value);
  }
  const km = variant.keyMap;
  return {
    score: readNum(byName, km.score),
    hiscore: readNum(byName, km.hiscore),
    planeX: readNum(byName, 'x'),
    planeY: readNum(byName, 'y'),
    bombX: readNum(byName, 'a'),
    bombY: readNum(byName, 'b'),
    drop: readNum(byName, km.drop),
    skill: readNum(byName, km.skill),
    rate: readNum(byName, km.rate),
    bombHit: readNum(byName, km.bomb),
    crashHit: readNum(byName, km.crash),
  };
}
