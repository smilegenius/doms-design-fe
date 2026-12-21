import type { LabId, LabState, Viewer } from './model';

// ── V1 simulations: scenarios, each with variations ──────────────────────────
// A scenario is one job a lab does (price a case, ship it, fix a mistake…).
// A variation is the same job with one thing different (two payers, a staged
// denture, a user who can't see prices…), so the nuance is shown, not told.

export interface SimStep {
  title: string;
  body: string;
  /** What to say on a call. */ say?: string;
  /** data-tour of the area to highlight. */ target: string;
  /** Where the step happens; Next and Back go there. */ path: string | ((s: LabState) => string);
  /** The real click that completes it moves the walkthrough on. */ done?: (s: LabState, path: string) => boolean;
  /** "Do it for me": runs the step's action for a first-time user. */ act?: { label: string; run: () => void };
  /** Team training: how the logic works, in plain words, plus where it lives in the code. */ logic?: { rule: string; inputs?: string; output?: string; code?: string };
}
export interface Variant {
  key: string; label: string; /** One line: what's different in this variation. */ differs: string;
  lab: LabId; /** resetLab preset: 'before-setup', 'live' or a script event id. */ preset: string;
  viewer?: Partial<Viewer>; steps: SimStep[]; /** The number or outcome to check at the end. */ result: string;
}
/** client = demos for labs; team = training for the development team (logic shown on every step). */
export type Audience = 'client' | 'team';
export interface Sim { key: string; n: number; audience: Audience; title: string; for: string; shows: string; takeaway: string; variants: Variant[] }
