/** Front nine = holes 1-9, back nine = holes 10-18. Only confirmed (validated) strokes count. */
export type ServerHole = { hole: number; strokes: number | null; isOut: boolean; status: string } | null;
export type Nines = { front: number | null; back: number | null };

/** From a server leaderboard entry's `holes` array. null = nothing confirmed on that nine yet. */
export function ninesFromHoles(holes: ServerHole[] | undefined): Nines {
  let front: number | null = null;
  let back: number | null = null;
  for (const h of holes ?? []) {
    if (!h || h.isOut || h.status !== 'VALIDATED' || typeof h.strokes !== 'number') continue;
    if (h.hole <= 9) front = (front ?? 0) + h.strokes;
    else back = (back ?? 0) + h.strokes;
  }
  return { front, back };
}

/**
 * From the tablet/leaderboard player shape: scores.IN = holes 1-9, scores.OUT = holes 10-18,
 * counted only when approved by the player or set by a marshal.
 */
export function ninesFromPlayer(p: any): Nines {
  const sum = (key: 'IN' | 'OUT') => {
    let total: number | null = null;
    (p?.scores?.[key] ?? []).forEach((v: any, i: number) => {
      const confirmed = !!p?.approvals?.[key]?.[i] || !!p?.marshalEdited?.[key]?.[i];
      if (confirmed && typeof v === 'number' && v > 0) total = (total ?? 0) + v;
    });
    return total;
  };
  return { front: sum('IN'), back: sum('OUT') };
}

export const nineLabel = (n: number | null) => (n == null ? '-' : String(n));
