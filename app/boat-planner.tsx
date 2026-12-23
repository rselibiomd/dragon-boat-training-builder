"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { ConsoleTheme } from "./page";
import BoatPlannerCore from "./boat-planner-core";
import { baseRoleFor, mergeSquadDraft, mergeSquadRoster } from "./squad-roster";
import "./boat-planner-native.css";
import "./boat-planner-quick-roster.css";
import "./boat-planner-mode.css";

type BoatPlannerProps = {
  theme: ConsoleTheme;
  onThemeChange: (theme: ConsoleTheme) => void;
  sessionTitle: string;
  sessionDate: string;
  sessionId: string;
};

type SquadRole = "Core" | "Reserve" | "Waitlist" | "Development" | "Inactive";
type SquadRoleOption = SquadRole | "None";
type Attendance = "Confirmed" | "Unconfirmed" | "Out";
type ClubRole = "Paddler" | "Coach" | "Drummer" | "Steer";
type PhysicalRole = "Paddler" | "Drummer" | "Steer" | "Off-boat";
type Panel = "" | "roster" | "reserves";
type LineupStatus = "Draft" | "Final" | "Revised";

type StoredPaddler = {
  id: string;
  name: string;
  participating?: boolean;
  sessionRole?: string;
  eligibleRoles?: string[];
  clubRoles?: string[];
  sidePref?: string;
  sideExclusive?: boolean;
  weightKg?: number | null;
  preferredPosition?: string;
  [key: string]: unknown;
};

type SquadMember = { role: SquadRole; priority: number | null };
type Squad = {
  id: string;
  name: string;
  createdAt: string;
  coreFirst: boolean;
  members: Partial<Record<string, SquadMember>>;
};
type TodayAssignment = { physicalRole: PhysicalRole; coachToday: boolean };
type NativeSessionState = {
  attendance: Record<string, Attendance>;
  activated: Record<string, boolean>;
  assignments: Record<string, TodayAssignment>;
};
type StoredSeat = {
  row?: number;
  leftId?: string | null;
  rightId?: string | null;
  leftLocked?: boolean;
  rightLocked?: boolean;
  [key: string]: unknown;
};
type StoredBoat = {
  seats?: StoredSeat[];
  steerId?: string | null;
  drummerId?: string | null;
  [key: string]: unknown;
};
type StoredDraft = {
  version?: number;
  paddlers?: StoredPaddler[];
  boats?: StoredBoat[];
  spares?: StoredPaddler[];
  rebuildNeeded?: boolean;
  savedAt?: string;
  [key: string]: unknown;
};
type LineupStatusRecord = { status: LineupStatus; at: string };
type SquadPlannerBackup = {
  roster: StoredPaddler[];
  draft: StoredDraft | null;
  savedAt: string;
};

const ROSTER_KEY = "kdbc-boat-roster-v1";
const DRAFT_KEY = "kdbc-boat-draft-v1";
const SQUADS_KEY = "kdbc-squads-v1";
const ACTIVE_SQUAD_KEY = "kdbc-active-squad-v1";
const SESSION_STATES_KEY = "kdbc-squad-session-state-v1";
const CLUB_ROLES_KEY = "kdbc-club-roles-native-v1";
const LINEUP_STATUS_KEY = "kdbc-lineup-status-v1";
const OLD_MULTI_ROLE_KEY = "kdbc-multi-role-session-v1";
const SQUAD_MODE_ACTIVE_KEY = "kdbc-squad-mode-active-v1";
const SQUAD_BACKUP_KEY = "kdbc-roster-before-squad-v1";
const OTHER_SQUAD_ROLES: SquadRoleOption[] = ["None", "Reserve", "Waitlist", "Development", "Inactive"];
const CLUB_ROLES: ClubRole[] = ["Paddler", "Coach", "Drummer", "Steer"];
const ATTENDANCE_BUTTONS: Array<{ value: Attendance; symbol: string; short: string }> = [
  { value: "Confirmed", symbol: "✓", short: "Going" },
  { value: "Unconfirmed", symbol: "?", short: "Unknown" },
  { value: "Out", symbol: "×", short: "Out" },
];

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function repairBaseRoster(records: StoredPaddler[]) {
  return records.map((paddler) => paddler.sessionRole === "Unavailable"
    ? { ...paddler, sessionRole: baseRoleFor(paddler) }
    : paddler);
}

function repairBaseDraft(draft: StoredDraft | null) {
  if (!draft) return null;
  const paddlers = Array.isArray(draft.paddlers) ? repairBaseRoster(draft.paddlers) : draft.paddlers;
  const repairedMap = new Map((paddlers || []).map((paddler) => [paddler.id, paddler]));
  const spares = Array.isArray(draft.spares)
    ? draft.spares.map((paddler) => repairedMap.get(paddler.id) || (paddler.sessionRole === "Unavailable" ? { ...paddler, sessionRole: baseRoleFor(paddler) } : paddler))
    : draft.spares;
  return { ...draft, paddlers, spares };
}

function clearSquadModeStorage() {
  window.localStorage.removeItem(SQUAD_MODE_ACTIVE_KEY);
  window.localStorage.removeItem(SQUAD_BACKUP_KEY);
}

function restoreRosterBackup() {
  const backup = readStorage<SquadPlannerBackup | null>(SQUAD_BACKUP_KEY, null);
  if (!backup) {
    clearSquadModeStorage();
    return null;
  }
  // Keep profile edits and new paddlers from Squad Mode, but return attendance
  // and session roles to their pre-Squad values.
  const baseRoster = Array.isArray(backup.roster) ? backup.roster : [];
  const roster = mergeSquadRoster(baseRoster, readStorage<unknown>(ROSTER_KEY, []));
  const repaired: SquadPlannerBackup = {
    ...backup,
    roster,
    draft: repairBaseDraft(mergeSquadDraft(backup.draft, baseRoster, roster)),
  };
  writeStorage(ROSTER_KEY, repaired.roster);
  if (repaired.draft) writeStorage(DRAFT_KEY, repaired.draft);
  else window.localStorage.removeItem(DRAFT_KEY);
  clearSquadModeStorage();
  return repaired;
}

function inferClubRoles(p: StoredPaddler): ClubRole[] {
  const source = Array.isArray(p.clubRoles) && p.clubRoles.length
    ? p.clubRoles
    : Array.isArray(p.eligibleRoles)
      ? p.eligibleRoles
      : [];
  const roles = source.filter((role): role is ClubRole => CLUB_ROLES.includes(role as ClubRole));
  if (p.sessionRole === "Steer" && !roles.includes("Steer")) roles.push("Steer");
  if (p.sessionRole === "Drummer" && !roles.includes("Drummer")) roles.push("Drummer");
  if ((!roles.length || p.sessionRole === "Paddler") && !roles.includes("Paddler")) roles.unshift("Paddler");
  return [...new Set(roles)];
}

function defaultPhysicalRole(roles: ClubRole[], current?: string): PhysicalRole {
  if (current === "Steer" && roles.includes("Steer")) return "Steer";
  if (current === "Drummer" && roles.includes("Drummer")) return "Drummer";
  if (roles.includes("Paddler")) return "Paddler";
  if (roles.includes("Drummer")) return "Drummer";
  if (roles.includes("Steer")) return "Steer";
  return "Off-boat";
}

function normalizeSquads(value: unknown): Squad[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const raw = item as Partial<Squad>;
    if (!raw.id || !raw.name) return [];
    return [{
      id: String(raw.id),
      name: String(raw.name),
      createdAt: String(raw.createdAt || new Date().toISOString()),
      coreFirst: raw.coreFirst !== false,
      members: raw.members && typeof raw.members === "object" ? raw.members : {},
    }];
  });
}

function formatStamp(iso: string) {
  if (!iso) return "Not timestamped";
  try {
    return new Date(iso).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "Not timestamped";
  }
}

export default function BoatPlanner(props: BoatPlannerProps) {
  const [hydrated, setHydrated] = useState(false);
  const [roster, setRoster] = useState<StoredPaddler[]>([]);
  const [squads, setSquads] = useState<Squad[]>([]);
  const [activeSquadId, setActiveSquadId] = useState("");
  const [sessionStates, setSessionStates] = useState<Record<string, NativeSessionState>>({});
  const [clubRoles, setClubRoles] = useState<Record<string, ClubRole[]>>({});
  const [lineupStatuses, setLineupStatuses] = useState<Record<string, LineupStatusRecord>>({});
  const [panel, setPanel] = useState<Panel>("");
  const [raceDay, setRaceDay] = useState(false);
  const [squadMode, setSquadMode] = useState(false);
  const [plannerVersion, setPlannerVersion] = useState(0);
  const [buildFromSquadPending, setBuildFromSquadPending] = useState(false);
  const [message, setMessage] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [rosterSearch, setRosterSearch] = useState("");

  const sessionLabel = `${props.sessionTitle}::${props.sessionDate || "Date not set"}`;
  const sessionKey = `${activeSquadId || "no-squad"}::${props.sessionTitle}::${props.sessionDate || "Date not set"}`;
  const activeSquad = useMemo(() => squads.find((s) => s.id === activeSquadId) ?? null, [activeSquadId, squads]);
  const rosterMap = useMemo(() => new Map(roster.map((p) => [p.id, p])), [roster]);
  const sessionState = sessionStates[sessionKey] ?? { attendance: {}, activated: {}, assignments: {} };
  const lineupStatus = lineupStatuses[sessionKey] ?? { status: "Draft" as LineupStatus, at: "" };

  function refreshRoster() {
    const storedRoster = squadMode
      ? readStorage<StoredPaddler[]>(ROSTER_KEY, [])
      : repairBaseRoster(readStorage<StoredPaddler[]>(ROSTER_KEY, []));
    const storedDraft = squadMode
      ? readStorage<StoredDraft | null>(DRAFT_KEY, null)
      : repairBaseDraft(readStorage<StoredDraft | null>(DRAFT_KEY, null));
    const next = storedRoster.length ? storedRoster : Array.isArray(storedDraft?.paddlers) ? storedDraft.paddlers : [];
    setRoster(next);
    setClubRoles((current) => {
      const updated = { ...current };
      next.forEach((p) => { if (!updated[p.id]?.length) updated[p.id] = inferClubRoles(p); });
      return updated;
    });
  }

  useEffect(() => {
    if (window.localStorage.getItem(SQUAD_MODE_ACTIVE_KEY) === "1") restoreRosterBackup();

    const storedRoster = repairBaseRoster(readStorage<StoredPaddler[]>(ROSTER_KEY, []));
    const storedDraft = repairBaseDraft(readStorage<StoredDraft | null>(DRAFT_KEY, null));
    writeStorage(ROSTER_KEY, storedRoster);
    if (storedDraft) writeStorage(DRAFT_KEY, storedDraft);
    const nextRoster = storedRoster.length ? storedRoster : Array.isArray(storedDraft?.paddlers) ? storedDraft.paddlers : [];
    const nextSquads = normalizeSquads(readStorage<unknown>(SQUADS_KEY, []));
    const requested = window.localStorage.getItem(ACTIVE_SQUAD_KEY) || "";
    const nextActive = nextSquads.some((s) => s.id === requested) ? requested : nextSquads[0]?.id || "";
    const nextRoles = readStorage<Record<string, ClubRole[]>>(CLUB_ROLES_KEY, {});
    nextRoster.forEach((p) => { if (!nextRoles[p.id]?.length) nextRoles[p.id] = inferClubRoles(p); });
    const nextSessions = readStorage<Record<string, NativeSessionState>>(SESSION_STATES_KEY, {});
    const oldAssignments = readStorage<Record<string, Record<string, TodayAssignment>>>(OLD_MULTI_ROLE_KEY, {});
    if (nextActive && oldAssignments[sessionLabel]) {
      const nativeKey = `${nextActive}::${props.sessionTitle}::${props.sessionDate || "Date not set"}`;
      const existing = nextSessions[nativeKey] ?? { attendance: {}, activated: {}, assignments: {} };
      if (!Object.keys(existing.assignments || {}).length) nextSessions[nativeKey] = { ...existing, assignments: oldAssignments[sessionLabel] };
    }

    setRoster(nextRoster);
    setSquads(nextSquads);
    setActiveSquadId(nextActive);
    setClubRoles(nextRoles);
    setSessionStates(nextSessions);
    setLineupStatuses(readStorage<Record<string, LineupStatusRecord>>(LINEUP_STATUS_KEY, {}));
    setSquadMode(false);
    setHydrated(true);
  }, [props.sessionDate, props.sessionTitle, sessionLabel]);

  useEffect(() => { if (hydrated) writeStorage(SQUADS_KEY, squads); }, [hydrated, squads]);
  useEffect(() => { if (hydrated) window.localStorage.setItem(ACTIVE_SQUAD_KEY, activeSquadId); }, [activeSquadId, hydrated]);
  useEffect(() => { if (hydrated) writeStorage(SESSION_STATES_KEY, sessionStates); }, [hydrated, sessionStates]);
  useEffect(() => { if (hydrated) writeStorage(CLUB_ROLES_KEY, clubRoles); }, [clubRoles, hydrated]);
  useEffect(() => { if (hydrated) writeStorage(LINEUP_STATUS_KEY, lineupStatuses); }, [hydrated, lineupStatuses]);

  useEffect(() => {
    const onFocus = () => refreshRoster();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [squadMode]);

  useEffect(() => {
    if (!squadMode || !buildFromSquadPending) return;
    const timer = window.setTimeout(() => {
      const buildButton = document.querySelector<HTMLButtonElement>("[data-build-boat-button]");
      if (!buildButton || buildButton.disabled) {
        setMessage("The squad was loaded, but there are no eligible paddlers ready to build. Check attendance, Core/Reserve status, and Today assignments.");
        setBuildFromSquadPending(false);
        return;
      }
      buildButton.click();
      setMessage(`${activeSquad?.name || "Squad"} was used to build the boat. You can now review, move, or lock seats.`);
      setBuildFromSquadPending(false);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [buildFromSquadPending, plannerVersion, activeSquad?.name, squadMode]);

  function enableSquadMode() {
    const currentRoster = repairBaseRoster(readStorage<StoredPaddler[]>(ROSTER_KEY, []));
    const currentDraft = repairBaseDraft(readStorage<StoredDraft | null>(DRAFT_KEY, null));
    writeStorage(ROSTER_KEY, currentRoster);
    if (currentDraft) writeStorage(DRAFT_KEY, currentDraft);
    const backup: SquadPlannerBackup = {
      roster: currentRoster,
      draft: currentDraft,
      savedAt: new Date().toISOString(),
    };
    writeStorage(SQUAD_BACKUP_KEY, backup);
    window.localStorage.setItem(SQUAD_MODE_ACTIVE_KEY, "1");
    setRoster(currentRoster);
    setSquadMode(true);
    setMessage("Squad Mode is on. Squad settings control only the Squad build. Your normal roster attendance and roles are preserved separately.");
  }

  function disableSquadMode() {
    const backup = restoreRosterBackup();
    setSquadMode(false);
    setPanel("");
    setRaceDay(false);
    setBuildFromSquadPending(false);
    setMessage("");
    clearRosterSearch();
    if (backup) setRoster(backup.roster);
    else {
      const repairedRoster = repairBaseRoster(readStorage<StoredPaddler[]>(ROSTER_KEY, []));
      const repairedDraft = repairBaseDraft(readStorage<StoredDraft | null>(DRAFT_KEY, null));
      writeStorage(ROSTER_KEY, repairedRoster);
      if (repairedDraft) writeStorage(DRAFT_KEY, repairedDraft);
      setRoster(repairedRoster);
    }
    setPlannerVersion((value) => value + 1);
  }

  function rolesFor(id: string) {
    const p = rosterMap.get(id);
    return clubRoles[id]?.length ? clubRoles[id] : p ? inferClubRoles(p) : [];
  }

  function assignmentFor(id: string): TodayAssignment {
    const p = rosterMap.get(id);
    return sessionState.assignments[id] ?? { physicalRole: defaultPhysicalRole(rolesFor(id), p?.sessionRole), coachToday: false };
  }

  function attendanceFor(id: string): Attendance {
    return sessionState.attendance[id] ?? "Unconfirmed";
  }

  function reviseIfFinal() {
    setLineupStatuses((current) => current[sessionKey]?.status === "Final"
      ? { ...current, [sessionKey]: { status: "Revised", at: new Date().toISOString() } }
      : current);
  }

  function updateCurrentSession(mutator: (state: NativeSessionState) => void) {
    setSessionStates((current) => {
      const base = current[sessionKey] ?? { attendance: {}, activated: {}, assignments: {} };
      const next = {
        attendance: { ...base.attendance },
        activated: { ...base.activated },
        assignments: { ...base.assignments },
      };
      mutator(next);
      return { ...current, [sessionKey]: next };
    });
  }

  function createSquad() {
    const name = window.prompt("Squad / team name")?.trim();
    if (!name) return;
    const id = `squad-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setSquads((current) => [{ id, name, createdAt: new Date().toISOString(), coreFirst: true, members: {} }, ...current]);
    setActiveSquadId(id);
    setPanel("roster");
    setMessage("Squad created. Assign Core, Reserve, Waitlist, or Development roles below.");
  }

  function deleteSquad() {
    if (!activeSquad || !window.confirm(`Delete ${activeSquad.name}? This will not delete anyone from the club roster.`)) return;
    const next = squads.filter((s) => s.id !== activeSquad.id);
    setSquads(next);
    setActiveSquadId(next[0]?.id || "");
    setPanel("");
  }

  function setSquadRole(id: string, role: SquadRoleOption) {
    if (!activeSquad) return;
    setSquads((current) => current.map((s) => {
      if (s.id !== activeSquad.id) return s;
      const members = { ...s.members };
      if (role === "None") delete members[id];
      else members[id] = { ...(members[id] || { priority: null }), role };
      return { ...s, members };
    }));
    if (role !== "Reserve") updateCurrentSession((state) => { delete state.activated[id]; });
    reviseIfFinal();
  }

  function toggleCore(id: string, checked: boolean) {
    setSquadRole(id, checked ? "Core" : "None");
  }

  function setReservePriority(id: string, value: string) {
    if (!activeSquad) return;
    const parsed = Number(value);
    setSquads((current) => current.map((s) => s.id !== activeSquad.id ? s : {
      ...s,
      members: {
        ...s.members,
        [id]: {
          ...(s.members[id] || { role: "Reserve" as SquadRole }),
          priority: Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null,
        },
      },
    }));
  }

  function setAttendance(id: string, value: Attendance) {
    updateCurrentSession((state) => {
      state.attendance[id] = value;
      if (value !== "Confirmed") delete state.activated[id];
    });
    reviseIfFinal();
  }

  function setClubRole(id: string, role: ClubRole, checked: boolean) {
    const currentRoles = rolesFor(id);
    const nextRoles = checked ? [...new Set([...currentRoles, role])] : currentRoles.filter((r) => r !== role);
    setClubRoles((current) => ({ ...current, [id]: nextRoles }));
    const a = assignmentFor(id);
    updateCurrentSession((state) => {
      let physicalRole = a.physicalRole;
      if (physicalRole !== "Off-boat" && !nextRoles.includes(physicalRole as ClubRole)) physicalRole = defaultPhysicalRole(nextRoles);
      state.assignments[id] = { physicalRole, coachToday: nextRoles.includes("Coach") ? a.coachToday : false };
    });
    reviseIfFinal();
  }

  function setTodayRole(id: string, physicalRole: PhysicalRole) {
    const a = assignmentFor(id);
    updateCurrentSession((state) => { state.assignments[id] = { ...a, physicalRole }; });
    reviseIfFinal();
  }

  function setCoachToday(id: string, coachToday: boolean) {
    const a = assignmentFor(id);
    updateCurrentSession((state) => { state.assignments[id] = { ...a, coachToday }; });
    reviseIfFinal();
  }

  const stats = useMemo(() => {
    if (!activeSquad) return {
      core: 0, reserves: 0, waitlist: 0, coreConfirmed: 0, coreOut: 0, coreUnconfirmed: 0,
      corePaddlersReady: 0, reserveActive: 0, reserveConfirmed: 0, openCoreSpots: 0,
    };
    const entries = Object.entries(activeSquad.members).filter(([id, member]) => Boolean(member && rosterMap.has(id)));
    const idsByRole = (role: SquadRole) => entries.filter(([, member]) => member?.role === role).map(([id]) => id);
    const coreIds = idsByRole("Core");
    const reserveIds = idsByRole("Reserve");
    const waitlistIds = idsByRole("Waitlist");
    const coreConfirmed = coreIds.filter((id) => attendanceFor(id) === "Confirmed").length;
    const coreOut = coreIds.filter((id) => attendanceFor(id) === "Out").length;
    const coreUnconfirmed = coreIds.filter((id) => attendanceFor(id) === "Unconfirmed").length;
    const corePaddlersReady = coreIds.filter((id) => attendanceFor(id) === "Confirmed" && assignmentFor(id).physicalRole === "Paddler" && rolesFor(id).includes("Paddler")).length;
    const reserveConfirmed = reserveIds.filter((id) => attendanceFor(id) === "Confirmed").length;
    const reserveActive = reserveIds.filter((id) => attendanceFor(id) === "Confirmed" && sessionState.activated[id] && assignmentFor(id).physicalRole === "Paddler").length;
    return {
      core: coreIds.length,
      reserves: reserveIds.length,
      waitlist: waitlistIds.length,
      coreConfirmed,
      coreOut,
      coreUnconfirmed,
      corePaddlersReady,
      reserveActive,
      reserveConfirmed,
      openCoreSpots: Math.max(0, coreIds.length - corePaddlersReady - reserveActive),
    };
  }, [activeSquad, clubRoles, rosterMap, sessionState]);

  function toggleReserve(id: string) {
    if (!activeSquad) return;
    if (!activeSquad.coreFirst) return setMessage("Practice pool mode already includes confirmed Reserve paddlers.");
    if (attendanceFor(id) !== "Confirmed") return setMessage("A Reserve must be Confirmed before being activated.");
    if (assignmentFor(id).physicalRole !== "Paddler") return setMessage("A Reserve assigned as Drummer or Steer does not need a paddler-seat activation.");
    const active = Boolean(sessionState.activated[id]);
    if (!active && stats.openCoreSpots <= 0) return setMessage("There are no open Core paddling spots. A confirmed Core paddler will not be displaced automatically.");
    updateCurrentSession((state) => {
      if (active) delete state.activated[id];
      else state.activated[id] = true;
    });
    reviseIfFinal();
  }

  function setCoreFirst(coreFirst: boolean) {
    if (!activeSquad) return;
    setSquads((current) => current.map((s) => s.id === activeSquad.id ? { ...s, coreFirst } : s));
    reviseIfFinal();
  }

  function applySquadToPlanner(buildNow = false) {
    if (!squadMode) return setMessage("Turn on Squad Mode before building from a Squad.");
    if (!activeSquad) return setMessage("Create or select a Squad first.");
    const currentRoster = readStorage<StoredPaddler[]>(ROSTER_KEY, roster);
    const nextRoster = currentRoster.map((p) => {
      const member = activeSquad.members[p.id];
      const attendance = attendanceFor(p.id);
      const roles = rolesFor(p.id);
      const a = assignmentFor(p.id);
      const inWorkingSquad = Boolean(member && !["Inactive", "Waitlist"].includes(member.role));
      let participating = false;
      let sessionRole = p.sessionRole === "Unavailable" ? baseRoleFor(p) : (p.sessionRole || baseRoleFor(p));

      if (attendance === "Confirmed" && inWorkingSquad) {
        if (a.physicalRole === "Steer" && roles.includes("Steer")) {
          participating = true;
          sessionRole = "Steer";
        } else if (a.physicalRole === "Drummer" && roles.includes("Drummer")) {
          participating = true;
          sessionRole = "Drummer";
        } else if (a.physicalRole === "Paddler" && roles.includes("Paddler") && member) {
          const selected = member.role === "Core"
            || (member.role === "Reserve" && (!activeSquad.coreFirst || Boolean(sessionState.activated[p.id])))
            || (member.role === "Development" && !activeSquad.coreFirst);
          if (selected) {
            participating = true;
            sessionRole = "Paddler";
          }
        }
      }
      return { ...p, participating, sessionRole, eligibleRoles: roles.filter((r) => r !== "Coach") };
    });

    writeStorage(ROSTER_KEY, nextRoster);
    const d = readStorage<StoredDraft | null>(DRAFT_KEY, null);
    if (d?.version === 1) {
      const byId = new Map(nextRoster.map((p) => [p.id, p]));
      const nextBoats = (d.boats || []).map((boat) => ({
        ...boat,
        seats: (boat.seats || []).map((seat) => {
          const left = seat.leftId ? byId.get(seat.leftId) : undefined;
          const right = seat.rightId ? byId.get(seat.rightId) : undefined;
          const keepLeft = Boolean(left?.participating && left.sessionRole === "Paddler");
          const keepRight = Boolean(right?.participating && right.sessionRole === "Paddler");
          return {
            ...seat,
            leftId: keepLeft ? seat.leftId : null,
            rightId: keepRight ? seat.rightId : null,
            leftLocked: Boolean(keepLeft && seat.leftLocked),
            rightLocked: Boolean(keepRight && seat.rightLocked),
          };
        }),
        steerId: boat.steerId && byId.get(boat.steerId)?.participating && byId.get(boat.steerId)?.sessionRole === "Steer" ? boat.steerId : null,
        drummerId: boat.drummerId && byId.get(boat.drummerId)?.participating && byId.get(boat.drummerId)?.sessionRole === "Drummer" ? boat.drummerId : null,
      }));
      const assigned = new Set(nextBoats.flatMap((boat) => (boat.seats || []).flatMap((seat) => [seat.leftId, seat.rightId])).filter(Boolean));
      d.paddlers = nextRoster;
      d.boats = nextBoats;
      d.spares = nextRoster.filter((p) => p.participating && p.sessionRole === "Paddler" && !assigned.has(p.id));
      d.rebuildNeeded = true;
      d.savedAt = new Date().toISOString();
      writeStorage(DRAFT_KEY, d);
    }

    setRoster(nextRoster);
    reviseIfFinal();
    setPlannerVersion((v) => v + 1);
    const activePaddlers = nextRoster.filter((p) => p.participating && p.sessionRole === "Paddler").length;
    const officials = nextRoster.filter((p) => p.participating && ["Steer", "Drummer"].includes(String(p.sessionRole))).length;

    if (buildNow) {
      if (!activePaddlers) {
        setMessage("No paddlers from this Squad are ready to build. Confirm attendance and Today assignments first.");
        return;
      }
      setMessage(`${activePaddlers} paddlers from ${activeSquad.name} are ready. Building the boat now.`);
      setBuildFromSquadPending(true);
    } else {
      setMessage(`${activePaddlers} paddlers and ${officials} boat official${officials === 1 ? "" : "s"} loaded from ${activeSquad.name}.`);
    }
  }

  function updateLocks(mode: "lead" | "front" | "all" | "unlock") {
    const d = readStorage<StoredDraft | null>(DRAFT_KEY, null);
    if (!d?.boats?.length) return setMessage("Build a lineup first, then use the group lock controls.");
    d.boats = d.boats.map((boat) => ({
      ...boat,
      seats: (boat.seats || []).map((seat) => {
        const row = Number(seat.row || 0);
        const lock = mode === "all" || (mode === "front" && row <= 3) || (mode === "lead" && row === 1);
        return {
          ...seat,
          leftLocked: mode === "unlock" ? false : lock ? Boolean(seat.leftId) : Boolean(seat.leftLocked),
          rightLocked: mode === "unlock" ? false : lock ? Boolean(seat.rightId) : Boolean(seat.rightLocked),
        };
      }),
    }));
    d.savedAt = new Date().toISOString();
    writeStorage(DRAFT_KEY, d);
    reviseIfFinal();
    setPlannerVersion((v) => v + 1);
    setMessage(mode === "lead" ? "Lead pair locked in Row 1." : mode === "front" ? "Front three rows locked." : mode === "all" ? "All occupied seats locked." : "All seat locks cleared.");
  }

  function togglePanel(next: Panel) {
    refreshRoster();
    setPanel((current) => current === next ? "" : next);
  }

  function submitRosterSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRosterSearch(searchDraft.trim());
  }

  function clearRosterSearch() {
    setSearchDraft("");
    setRosterSearch("");
  }

  const sortedRoster = useMemo(
    () => [...roster].sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [roster],
  );

  const filteredRoster = useMemo(() => {
    const query = rosterSearch.trim().toLowerCase();
    if (!query) return sortedRoster;
    return sortedRoster.filter((p) => {
      const member = activeSquad?.members[p.id];
      const roles = rolesFor(p.id).join(" ").toLowerCase();
      return p.name.toLowerCase().includes(query)
        || (member?.role || "").toLowerCase().includes(query)
        || roles.includes(query);
    });
  }, [activeSquad, clubRoles, rosterSearch, sessionState, sortedRoster]);

  const reserveMembers = useMemo(
    () => activeSquad
      ? Object.entries(activeSquad.members)
          .filter(([id, m]) => m?.role === "Reserve" && rosterMap.has(id))
          .sort((a, b) => ((a[1]?.priority || 999) - (b[1]?.priority || 999)))
      : [],
    [activeSquad, rosterMap],
  );

  const unresolvedCore = useMemo(
    () => activeSquad
      ? Object.entries(activeSquad.members).filter(([id, m]) => m?.role === "Core" && rosterMap.has(id) && (attendanceFor(id) !== "Confirmed" || assignmentFor(id).physicalRole !== "Paddler"))
      : [],
    [activeSquad, clubRoles, rosterMap, sessionState],
  );

  return (
    <div className={`boat-planner-native ${raceDay && squadMode ? "native-race-day" : ""}`}>
      <section className={`native-mode-bar ${squadMode ? "is-squad-mode" : "is-roster-mode"}`} aria-label="Boat planner source mode">
        <div>
          <span>Boat source</span>
          <strong>{squadMode ? "Squad Mode" : "Roster & Attendance"}</strong>
          <small>{squadMode
            ? "The selected Squad controls only the Squad build. Your normal roster attendance and roles are preserved until you leave Squad Mode."
            : "Default mode. The regular Roster & Attendance settings below are the source of truth for who is available to build the boat."}</small>
        </div>
        <button type="button" onClick={squadMode ? disableSquadMode : enableSquadMode}>
          {squadMode ? "Return to Roster & Attendance" : "Use Squad Mode"}
        </button>
      </section>

      {squadMode && (
        <section className="native-squad-console" aria-label="Squad and role planner">
          <div className="native-squad-topline">
            <div className="native-squad-heading">
              <span>Squad / Team</span>
              <strong>{activeSquad?.name || "No squad selected"}</strong>
              <small>{activeSquad ? `${stats.core} Core · ${stats.reserves} Reserves · ${stats.waitlist} Waitlist` : "Create a fixed team from the club roster"}</small>
            </div>

            <label className="native-field">
              <span>Squad</span>
              <select value={activeSquadId} onChange={(e) => { setActiveSquadId(e.target.value); setPanel(""); clearRosterSearch(); refreshRoster(); }}>
                <option value="">Choose squad...</option>
                {squads.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>

            <div className="native-squad-actions">
              <button type="button" onClick={createSquad}>+ New squad</button>
              <button type="button" disabled={!activeSquad} onClick={() => togglePanel("roster")}>Quick roster</button>
              <button type="button" disabled={!activeSquad} onClick={() => togglePanel("reserves")}>Reserve desk</button>
              <button type="button" onClick={() => setRaceDay((v) => !v)}>{raceDay ? "Exit race day" : "Race day"}</button>
              <button type="button" onClick={refreshRoster}>Refresh roster</button>
            </div>

            <label className="native-field native-status">
              <span>Lineup</span>
              <select value={lineupStatus.status} onChange={(e) => setLineupStatuses((current) => ({ ...current, [sessionKey]: { status: e.target.value as LineupStatus, at: new Date().toISOString() } }))}>
                <option>Draft</option>
                <option>Final</option>
                <option>Revised</option>
              </select>
              <small>{formatStamp(lineupStatus.at)}</small>
            </label>
          </div>

          {activeSquad && <>
            <div className="native-squad-summary">
              <span><b>{stats.coreConfirmed}/{stats.core}</b> Core confirmed</span>
              <span><b>{stats.coreUnconfirmed}</b> Core unconfirmed</span>
              <span><b>{stats.coreOut}</b> Core out</span>
              <span><b>{stats.reserveActive}/{stats.reserveConfirmed}</b> confirmed reserves active</span>
              <label className="native-core-toggle">
                <input type="checkbox" checked={activeSquad.coreFirst} onChange={(e) => setCoreFirst(e.target.checked)} />
                <span><b>Core-first</b><small>{activeSquad.coreFirst ? "Only Core plus activated Reserves enter paddling seats" : "Practice pool includes confirmed Core, Reserve, and Development paddlers"}</small></span>
              </label>
              <button className="native-apply" type="button" onClick={() => applySquadToPlanner(true)}>Build boat from squad →</button>
            </div>

            <div className="native-lock-row">
              <span><b>Quick locks</b><small>Use these after the Squad lineup is built to protect key seats during adjustments.</small></span>
              <button type="button" onClick={() => updateLocks("lead")}>Lock lead pair</button>
              <button type="button" onClick={() => updateLocks("front")}>Lock front 3</button>
              <button type="button" onClick={() => updateLocks("all")}>Lock boat</button>
              <button type="button" onClick={() => updateLocks("unlock")}>Unlock all</button>
            </div>
          </>}

          {message && <div className="native-message" role="status"><span>{message}</span><button type="button" aria-label="Dismiss message" onClick={() => setMessage("")}>×</button></div>}

          {panel === "roster" && activeSquad && (
            <div className="native-panel">
              <div className="native-panel-heading">
                <div><span>Quick roster</span><h3>Squad membership, roles, and today&apos;s assignment</h3></div>
                <button className="native-danger" type="button" onClick={deleteSquad}>Delete squad</button>
              </div>
              <p>Use the check controls for the things you change most often. Detailed Squad statuses and roles are still available when needed.</p>

              <form className="native-roster-search" onSubmit={submitRosterSearch}>
                <label>
                  <span>Find paddler</span>
                  <input type="search" value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} placeholder="Search name, squad status, or role" autoComplete="off" />
                </label>
                <button className="native-search-button" type="submit">Search</button>
                {rosterSearch && <button className="native-clear-search" type="button" onClick={clearRosterSearch}>Clear</button>}
                <small>{filteredRoster.length} of {sortedRoster.length} paddlers shown</small>
              </form>

              <div className="native-table-wrap">
                <table className="native-roster-table">
                  <thead>
                    <tr>
                      <th>Paddler</th>
                      <th>Squad status</th>
                      <th>Attendance</th>
                      <th>Club roles</th>
                      <th>Today</th>
                      <th>Reserve priority</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRoster.map((p) => {
                      const member = activeSquad.members[p.id];
                      const squadRole: SquadRoleOption = member ? member.role : "None";
                      const roles = rolesFor(p.id);
                      const a = assignmentFor(p.id);
                      const attendance = attendanceFor(p.id);
                      const physicalOptions = (["Paddler", "Drummer", "Steer"] as PhysicalRole[])
                        .filter((role) => roles.includes(role as ClubRole))
                        .concat("Off-boat");
                      const nonCoreStatus = squadRole === "Core" ? "None" : squadRole;

                      return (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.name}</strong>
                            <small>{p.sideExclusive ? `${p.sidePref} only` : `Pref ${p.sidePref || "Either"}`}{p.weightKg ? ` · ${p.weightKg} kg` : ""}</small>
                          </td>
                          <td>
                            <div className="native-squad-role-control">
                              <label className={`native-core-check ${squadRole === "Core" ? "is-active" : ""}`}>
                                <input type="checkbox" checked={squadRole === "Core"} onChange={(e) => toggleCore(p.id, e.target.checked)} />
                                <span><b>✓</b> Core</span>
                              </label>
                              <select aria-label={`${p.name} non-core squad status`} value={nonCoreStatus} disabled={squadRole === "Core"} onChange={(e) => setSquadRole(p.id, e.target.value as SquadRoleOption)}>
                                {OTHER_SQUAD_ROLES.map((role) => <option key={role}>{role}</option>)}
                              </select>
                            </div>
                          </td>
                          <td>
                            <div className="native-attendance-buttons" role="group" aria-label={`${p.name} attendance`}>
                              {ATTENDANCE_BUTTONS.map((item) => (
                                <button
                                  key={item.value}
                                  type="button"
                                  className={`${item.value.toLowerCase()} ${attendance === item.value ? "is-active" : ""}`}
                                  disabled={squadRole === "None" || squadRole === "Inactive"}
                                  onClick={() => setAttendance(p.id, item.value)}
                                  aria-pressed={attendance === item.value}
                                  title={item.value}
                                >
                                  <b>{item.symbol}</b><span>{item.short}</span>
                                </button>
                              ))}
                            </div>
                          </td>
                          <td>
                            <div className="native-role-chips">
                              {CLUB_ROLES.map((role) => (
                                <label key={role}>
                                  <input type="checkbox" checked={roles.includes(role)} onChange={(e) => setClubRole(p.id, role, e.target.checked)} />
                                  <span>{role}</span>
                                </label>
                              ))}
                            </div>
                          </td>
                          <td>
                            <select value={a.physicalRole} onChange={(e) => setTodayRole(p.id, e.target.value as PhysicalRole)}>
                              {physicalOptions.map((role) => <option key={role}>{role}</option>)}
                            </select>
                            {roles.includes("Coach") && (
                              <label className="native-coach-today">
                                <input type="checkbox" checked={a.coachToday} onChange={(e) => setCoachToday(p.id, e.target.checked)} />
                                <span>Coach today</span>
                              </label>
                            )}
                          </td>
                          <td>
                            <input aria-label={`${p.name} reserve priority`} disabled={squadRole !== "Reserve"} min="1" type="number" value={member?.priority ?? ""} onChange={(e) => setReservePriority(p.id, e.target.value)} placeholder="-" />
                          </td>
                        </tr>
                      );
                    })}
                    {!filteredRoster.length && (
                      <tr><td className="native-no-results" colSpan={6}>No paddlers match “{rosterSearch}”.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {panel === "reserves" && activeSquad && (
            <div className="native-panel native-reserve-panel">
              <div className="native-panel-heading"><div><span>Reserve desk</span><h3>Resolve Core availability before building the boat</h3></div></div>
              <div className="native-reserve-grid">
                <section>
                  <h4>Core issues</h4>
                  {unresolvedCore.length
                    ? unresolvedCore.map(([id]) => {
                        const p = rosterMap.get(id);
                        const a = assignmentFor(id);
                        const attendance = attendanceFor(id);
                        return <div className="native-reserve-row" key={id}><div><strong>{p?.name}</strong><small>{attendance !== "Confirmed" ? attendance : `${a.physicalRole} today, so a paddling spot opens`}</small></div></div>;
                      })
                    : <p>All Core paddlers are confirmed and assigned to paddling seats.</p>}
                </section>
                <section>
                  <h4>Reserves</h4>
                  {reserveMembers.length
                    ? reserveMembers.map(([id, member]) => {
                        const p = rosterMap.get(id);
                        const attendance = attendanceFor(id);
                        const a = assignmentFor(id);
                        const active = Boolean(sessionState.activated[id]);
                        return (
                          <div className="native-reserve-row" key={id}>
                            <div><strong>{p?.name}</strong><small>{member?.priority ? `Priority ${member.priority}` : "No fixed priority"} · {a.physicalRole} today</small></div>
                            <span className={`native-attendance ${attendance.toLowerCase()}`}>{attendance}</span>
                            <button disabled={attendance !== "Confirmed" || a.physicalRole !== "Paddler" || !activeSquad.coreFirst} type="button" onClick={() => toggleReserve(id)}>{active ? "Deactivate" : "Activate"}</button>
                          </div>
                        );
                      })
                    : <p>No Reserves assigned to this squad.</p>}
                </section>
              </div>
              {activeSquad.coreFirst && <p className="native-panel-note">Open Core paddling spots remaining: <b>{stats.openCoreSpots}</b>. Confirmed Core paddlers are never displaced automatically by a Reserve.</p>}
            </div>
          )}
        </section>
      )}

      {hydrated && <BoatPlannerCore key={plannerVersion} {...props} />}
    </div>
  );
}
