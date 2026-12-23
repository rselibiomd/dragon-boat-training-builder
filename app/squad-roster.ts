// Squad Mode works on a temporary copy of the club roster. These helpers fold
// permanent profile changes made during Squad Mode back into the pre-Squad
// roster when the coach returns to Roster & Attendance.

export type SquadRosterPaddler = {
  id: string;
  participating?: boolean;
  sessionRole?: string;
  eligibleRoles?: string[];
  [key: string]: unknown;
};

export type SquadRosterDraft<P extends SquadRosterPaddler = SquadRosterPaddler> = {
  paddlers?: P[];
  rebuildNeeded?: boolean;
  savedAt?: string;
  [key: string]: unknown;
};

export function baseRoleFor(paddler: SquadRosterPaddler) {
  const eligible = Array.isArray(paddler.eligibleRoles) ? paddler.eligibleRoles : [];
  if (eligible.includes("Paddler")) return "Paddler";
  if (eligible.includes("Steer")) return "Steer";
  if (eligible.includes("Drummer")) return "Drummer";
  return "Paddler";
}

export function repairBasePaddler<P extends SquadRosterPaddler>(paddler: P): P {
  if (!paddler.sessionRole || paddler.sessionRole === "Unavailable") {
    return { ...paddler, sessionRole: baseRoleFor(paddler) };
  }
  return paddler;
}

/**
 * Merge the Squad Mode working roster into the pre-Squad roster.
 *
 * - Profile edits made during Squad Mode are kept.
 * - Attendance (`participating`) and `sessionRole` return to their pre-Squad
 *   values, because Squad Mode changes them only for the Squad build.
 * - Paddlers added during Squad Mode are appended, so leaving Squad Mode never
 *   erases a new club member.
 * - Paddlers missing from the working roster keep their pre-Squad record.
 */
export function mergeSquadRoster<P extends SquadRosterPaddler>(baseRoster: P[], workingRoster: unknown): P[] {
  const working = Array.isArray(workingRoster)
    ? (workingRoster as P[]).filter((paddler) => paddler && typeof paddler === "object" && paddler.id)
    : [];
  const workingById = new Map(working.map((paddler) => [paddler.id, paddler]));

  const merged = baseRoster.map((basePaddler) => {
    const repairedBase = repairBasePaddler(basePaddler);
    const edited = workingById.get(basePaddler.id);
    if (!edited) return repairedBase;
    workingById.delete(basePaddler.id);
    return {
      ...repairedBase,
      ...edited,
      participating: repairedBase.participating,
      sessionRole: repairedBase.sessionRole,
    };
  });

  workingById.forEach((paddler) => merged.push(repairBasePaddler(paddler)));
  return merged;
}

/**
 * Align a pre-Squad draft with the merged roster. When the roster changed
 * during Squad Mode, the draft is flagged so the coach is prompted to rebuild.
 */
export function mergeSquadDraft<P extends SquadRosterPaddler, D extends SquadRosterDraft<P>>(
  draft: D | null,
  baseRoster: P[],
  mergedRoster: P[],
  now = new Date().toISOString(),
): D | null {
  if (!draft) return null;
  const rosterChanged = JSON.stringify(baseRoster.map(repairBasePaddler)) !== JSON.stringify(mergedRoster);
  if (!rosterChanged) return draft;
  return { ...draft, paddlers: mergedRoster, rebuildNeeded: true, savedAt: now };
}
