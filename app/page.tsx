"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import BoatPlanner from "./boat-planner";
import type { PrintExportFormat } from "./print-export";
import { RACE_PACE_SPM, SEASON_YEAR, WINTER_PROGRAM, formatFestivalDates, plannedRateCap, seasonContext, snapFestivalWeeks } from "./season-calendar";
import TimeTrialsPanel from "./time-trials-panel";
import { STROKE_REVIEWS_KEY, TIME_TRIALS_KEY } from "./time-trials";
import { attachReview, DATA_SCHEMA_VERSION, migrateLegacySession, newSessionId, updateSession, validateBackupData } from "./session-store";

type Focus = "Stability" | "Technique" | "Endurance" | "Power" | "Speed";
type LegacyFocus = "Connection" | "Timing";
type Crew = "Foundational" | "Performance" | "Mixed";
type Emphasis = "Auto" | "Stability" | "Catch" | "Timing" | "Connection" | "Exit & Recovery" | "Starts";
type IntervalUnit = "time" | "strokes" | "distance";
type ReviewStatus = "completed" | "modified" | "skipped";

type IntervalPlan = {
  unit: IntervalUnit;
  work: number;
  recoverySeconds: number;
  repetitions: number;
  targetRate: number;
  targetRpe: number;
  paceSecondsPer100m: number;
  stopCondition: string;
};

type Drill = {
  name: string;
  set: string;
  objective: string;
  cues: string[];
  status?: "active" | "limited";
};

type SessionBlock = {
  id: string;
  name: string;
  detail: string;
  minutes: number;
  icon: string;
  objective: string;
  set: string;
  cues: string[];
};

type SavedPlan = {
  id: string;
  sessionId?: string;
  title?: string;
  savedAt: string;
  focus: Focus | LegacyFocus;
  duration: number;
  crew: Crew;
  festivalWeeks: number;
  emphasis: Emphasis;
  variation?: number;
  notes: string;
  blocks?: SessionBlock[];
  intervalPlan?: IntervalPlan;
  sessionDate?: string;
};

type PracticeReview = {
  id: string;
  sessionId: string;
  sessionTitle: string;
  sessionDate: string;
  focus: Focus;
  status: ReviewStatus;
  actualRpe: number;
  actualRate?: number | null;
  targetRate?: number | null;
  conditions: string;
  revisit: string;
  drillUsed: string;
  drillEffectiveness: number | null;
  savedAt: string;
};

type Diagnostic = {
  issue: string;
  drill: Drill;
  why: string;
};

type TrainingPrintVariant = "run-sheet" | "detailed";
type TrainingDisplay = "builder" | "timeline" | "cards" | "compact";
export type ConsoleTheme = "dark" | "light" | "neo";

const FOCUSES: Focus[] = ["Stability", "Technique", "Endurance", "Power", "Speed"];
const DURATIONS = [60, 75, 90, 120];
const CREWS: Crew[] = ["Foundational", "Performance", "Mixed"];
const WEEKS = [12, 8, 6, 4, 3, 2, 1, 0];
const EMPHASES: Emphasis[] = ["Auto", "Stability", "Connection", "Timing", "Catch", "Exit & Recovery", "Starts"];
const emphasisLabel = (item: Emphasis) => item === "Starts" ? "Starts / Race" : item;
const PHASE_POSITION: Record<Focus, number> = { Stability: 0, Technique: 1, Endurance: 2, Power: 3, Speed: 4 };

const focusCopy: Record<Focus, { drill: string; main: string; cue: string }> = {
  Stability: {
    drill: "Hull control + posture",
    main: "Stability under movement",
    cue: "Build a stable platform before adding force",
  },
  Technique: {
    drill: "Catch lock + body linkage",
    main: "Connected stroke intervals",
    cue: "Connect the blade, body, and boat before adding pressure",
  },
  Endurance: {
    drill: "Efficient technique + crew rhythm",
    main: "Technical endurance intervals",
    cue: "Hold timing and length as fatigue builds",
  },
  Power: {
    drill: "Push–pull connection",
    main: "Power intervals",
    cue: "Add pressure only while connection and timing hold",
  },
  Speed: {
    drill: "Rate ladder + fast hands",
    main: "Race-pace repeats",
    cue: "Add rate only when power stays connected",
  },
};

const drillPools: Record<Focus | "Catch" | "Exit & Recovery" | "Starts", Drill[]> = {
  Stability: [
    {
      name: "Tall Paddling for Breathing",
      set: "Crunch into a tight ball and take 5 deep breaths. Sit tall and take 5 deep breaths. Compare the difference, then paddle 2 minutes while maintaining the taller posture.",
      objective: "Show how posture supports breathing, stability, and sustainable movement.",
      cues: ["Sit tall to breathe", "Long spine", "Hinge from the hips"],
    },
    {
      name: "Sectional Paddling",
      set: "Build boat speed and let it run. Paddle by seat pairs or sections: front 4, middle 4, back 6; then front half and back half. Rejoin the whole crew without changing the hull balance.",
      objective: "Develop section awareness while keeping the boat stable as paddlers enter and leave the stroke cycle.",
      cues: ["Watch the front", "Stay in unison", "Keep the hull quiet"],
    },
    {
      name: "Paddling Blind",
      status: "limited",
      set: "Take 10 strokes to establish boat speed. On the call, paddlers close their eyes and feel the hull and crew rhythm. Begin slower than normal; repeat only as control improves.",
      objective: "Improve balance and boat feel by reducing reliance on visual timing.",
      cues: ["Feel the boat", "Trust the rhythm", "Stay centred"],
    },
    {
      name: "Hang Time — Float It Back",
      set: "Use a 2:1 or 3:1 rhythm: normal drive through the water, then float the paddle back to the front. Compare 20 rushed recoveries with 20 strokes that allow the boat to glide.",
      objective: "Create stability and glide by removing unnecessary movement during recovery.",
      cues: ["Let it run", "Feel the glide", "Quiet recovery"],
    },
  ],
  Technique: [
    {
      name: "Push and Pull",
      set: "Start with the blade fully buried at the front. Pull through with best technique. At the exit, keep the blade in the water and move it back to the front. Repeat slowly, then transfer the same loaded feeling into normal strokes.",
      objective: "Help paddlers feel continuous blade load and recognize when pressure slips.",
      cues: ["Feel the water", "Do not lose the load", "Blade buried before pressure"],
    },
    {
      name: "Find Your Entry Point",
      set: "Place the blade fully buried at the exit and move it through the water toward the catch. Mark the natural reach point on the gunnel, then use that point during normal recovery.",
      objective: "Find effective reach and entry without collapsing or overreaching.",
      cues: ["Find your point"],
    },
    {
      name: "Upside Down Paddle",
      status: "limited",
      set: "Turn paddles upside down and move through the stroke slowly. Search for resistance instead of pushing through. Turn paddles back and reproduce the same heavy-water feeling with a fully buried blade.",
      objective: "Heighten awareness of heavy water, blade loading, and pressure transfer.",
      cues: ["Find heavy water", "Load before drive", "Do not slip"],
    },
    {
      name: "Use Your Body",
      set: "Take 10 strokes hands only; 10 hands and arms; 10 adding shoulders; 10 adding core rotation; 10 adding hip rotation; and 10 adding heel pressure and hip cycling. Briefly explain each layer.",
      objective: "Build the stroke progressively so paddlers feel whole-body connection rather than arm effort.",
      cues: ["Build the body", "Legs and hips", "Drive the boat"],
    },
    {
      name: "80/100 Rotation",
      set: "Paddle 10 strokes at about 80% of normal reach, then 10 strokes at 100% controlled rotation and reach. Keep the spine long, hinge from the hips, and avoid collapsing or over-rotating. Repeat while comparing connection and boat movement.",
      objective: "Build reach through controlled rotation and a hip hinge rather than arm extension or a collapsed spine.",
      cues: ["Rotate, then reach", "Stay long"],
    },
  ],
  Endurance: [
    {
      name: "Pause Before the Catch",
      set: "Hold paddles just above the water at full setup. On command, take 1 clean stroke and reset together. Build to short continuous sequences, then carry the same patience into sustained paddling.",
      objective: "Protect front-end patience and shared timing before adding duration.",
      cues: ["Hold the front"],
    },
    {
      name: "Part Paddling",
      set: "Build boat speed and let it run. Two paddlers at a time take 10 strokes with their seat partner, moving from seat 1 through seat 10 and back. Repeat with groups of 4, halves, or odds and evens.",
      objective: "Make section timing visible and teach paddlers to match the boat before adding effort.",
      cues: ["See the boat", "Stay together", "Match the front"],
    },
    {
      name: "Pause Strokes",
      set: "Hold paddles just above the water. On command, take 1 stroke and reset to the starting position. Repeat, then build to 2, 3, and up to 10 continuous strokes. Rest shoulders between sets.",
      objective: "Develop patience at the front and a shared start to every stroke sequence.",
      cues: ["Hold the front", "Reset together", "Bury first"],
    },
    {
      name: "Stroke Rate",
      set: "Paddle slowly for 10 strokes. On the call “3-2-1-Up,” increase rate together for 10 strokes. Return to the slower rhythm and repeat several times without losing length.",
      objective: "Teach the crew to change rate as one unit instead of accelerating individually.",
      cues: ["Rate up together", "Keep the length", "One rhythm"],
    },
    {
      name: "7-Up",
      set: "Whole boat takes 1 stroke, returns to the front and lets the boat glide. Then 2 continuous strokes and reset at the front. Build to 3, 4, 5, 6, then 7, keeping the first stroke clean before adding more.",
      objective: "Build shared timing and a clean reset at the front before adding continuous strokes.",
      cues: ["Together first", "Match the front"],
    },
  ],
  Power: [
    {
      name: "Use Your Body",
      set: "Take 10 strokes hands only; 10 hands and arms; 10 adding shoulders; 10 adding core rotation; 10 adding hip rotation; and 10 adding heel pressure and hip cycling. Explain the change in force between layers.",
      objective: "Show how progressively adding the body increases force without simply pulling harder with the arms.",
      cues: ["Build the body", "Legs and hips", "Drive the boat"],
    },
    {
      name: "Legs Cycling",
      set: "Try paddle-side foot forward, non-paddle-side foot forward, both legs behind, then both legs forward. Paddle briefly in each position and ask how the force transfer changes. Finish in the strongest stable position.",
      objective: "Help paddlers feel how leg position and hip cycling contribute to force production.",
      cues: ["Push the floor", "Stable seat", "Legs connect to the blade"],
    },
    {
      name: "Push and Pull",
      set: "Start with the blade fully buried at the front. Pull through with best technique. Keep the blade in the water at the exit and move it back to the front. Repeat, then apply the same load to 10 strong normal strokes.",
      objective: "Develop force against loaded water while preventing blade slip.",
      cues: ["Feel the water", "Do not lose the load", "Heavy before hard"],
    },
    {
      name: "Upside Down Paddle",
      set: "Turn paddles upside down and move through the stroke. Find resistance instead of rushing through it. Turn paddles back and take 20 strokes with full blades and the same heavy-water feeling.",
      objective: "Reinforce that effective power begins with connection to heavy water.",
      cues: ["Find heavy water", "Bury first", "Body drives the boat"],
    },
    {
      name: "Frankenstein",
      set: "At a low rate, paddlers keep their elbows straight so the paddle moves only through core rotation and cycling legs and hips. Use a short block, then return to normal paddling and keep the same body-led feel.",
      objective: "Create reach and power through rotation and the lower body rather than arm movement.",
      cues: ["No arms, rotate", "Show your back"],
    },
  ],
  Speed: [
    {
      name: "Stroke Rate",
      set: "Paddle slowly for 10 strokes. On “3-2-1-Up,” increase rate together for 10 strokes. Repeat, adding rate only while the crew preserves length, blade depth, and timing.",
      objective: "Increase stroke rate as one crew without shortening or rushing the front end.",
      cues: ["Rate up together", "Quick air, patient catch", "Keep the length"],
    },
    {
      name: "Hang Time — Float It Back",
      set: "Use a 2:1 rhythm between the drive and recovery. Feel the boat glide, then gradually reduce the air time while preserving the same clean run and relaxed recovery.",
      objective: "Teach paddlers to gain rate through efficient recovery rather than rushing the water phase.",
      cues: ["Let it run", "Rate comes from the air", "Do not rush the catch"],
    },
    {
      name: "Your Paddle Talks to You",
      set: "Paddle at a controlled rate and listen for splash at entry and exit. Increase the rate in short steps, stopping whenever the sound becomes noisy. Reset and repeat cleanly.",
      objective: "Use sound as immediate feedback for catch and exit quality as speed rises.",
      cues: ["Quiet is clean", "Bury first", "Out at the hip"],
    },
    {
      name: "Middle Acceleration",
      set: "Take 4–15 fast, powerful strokes at one-half to three-quarter length. Adjust the number to the crew’s strength and timing. Recover fully and repeat only when the boat is settled.",
      objective: "Develop fast acceleration without trading away blade load or crew synchronization.",
      cues: ["Fast but powerful", "Full blade", "Move together"],
    },
  ],
  Catch: [
    {
      name: "Catch and Pull",
      set: "Set up at the front. Catch and count one out loud before sitting up and pulling. Perform stopped or very slowly, then remove the count while keeping the same sequence.",
      objective: "Separate blade entry from pressure to correct splashing and early pulling.",
      cues: ["Bury first", "Catch, then go", "Quiet entry"],
    },
    {
      name: "Find Your Entry Point",
      set: "Place the blade fully buried at the exit and move it through the water toward the catch. Mark the natural reach point on the gunnel. Use that point as the target during normal air recovery.",
      objective: "Find an effective entry point without collapsing or overreaching.",
      cues: ["Drop to full blade", "Find your point", "Length without collapse"],
    },
    {
      name: "¼, ½, ¾, Whole Paddle",
      set: "Paddle first with only the blade corner in the water, then one-half, three-quarters, and finally the whole blade. Hold each depth long enough to clearly feel the difference.",
      objective: "Build awareness of blade depth and show why full burial is required for effective pressure.",
      cues: ["Full blade equals full power", "Bury first", "Quiet entry"],
    },
    {
      name: "Pause Strokes",
      set: "Hold paddles just above the water. Take 1 stroke on command and reset. Build gradually to 10 continuous strokes, preserving the same set position and simultaneous catch.",
      objective: "Develop front-end patience, preparation, and a synchronized entry.",
      cues: ["Hold the front", "Reset together", "Catch together"],
    },
  ],
  "Exit & Recovery": [
    {
      name: "Catch and Pull — Exit Correction",
      set: "Paddle with a consistent downward press through the drive. At the exit, lift the chest as the blade presses down and out. Transfer the clean exit into 20 normal strokes.",
      objective: "Correct shovelling and a negative blade angle at the exit.",
      cues: ["Press down and out", "Chest up", "Out at the hip"],
    },
    {
      name: "Hang Time — Float It Back",
      set: "Use a 2:1 or 3:1 rhythm: normal water phase, then float the paddle to the front. Compare rushed recovery with deliberate glide and keep the cleaner boat run.",
      objective: "Remove recovery rush and allow the boat to glide before the next catch.",
      cues: ["Let it run", "Feel the glide", "Hands travel quietly"],
    },
    {
      name: "Your Paddle Talks to You",
      set: "Listen to the sound of each entry and exit. Paddle at a steady rate and reduce splash at both ends of the stroke before adding speed.",
      objective: "Use sound to identify a clean exit and efficient blade path.",
      cues: ["Quiet is clean", "Out at the hip", "Relax forward"],
    },
    {
      name: "Do Not Spill the Champagne",
      set: "Imagine holding a fine glass in the bottom hand. Move through the stroke while keeping the bottom hand and arm parallel to the water. Repeat in short controlled sets.",
      objective: "Correct the bottom-arm path and maintain extension through exit and recovery.",
      cues: ["Do not spill", "Bottom arm level", "Smooth path"],
    },
  ],
  Starts: [
    {
      name: "Starts — First Strokes",
      set: "Take 3–5 slow, fully buried strokes from a dead stop at one-half to three-quarter length. Lean forward and slightly outside; the first movement is down into the water.",
      objective: "Move the boat cleanly from a dead stop before acceleration begins.",
      cues: ["First motion down", "Full blade", "Load together"],
    },
    {
      name: "Middle Acceleration",
      set: "Take 4–15 fast, powerful strokes at one-half to three-quarter length. Choose the count based on crew strength and timing, then recover fully before repeating.",
      objective: "Accelerate the hull after the first strokes without losing connection.",
      cues: ["Fast but powerful", "Full blade", "Accelerate together"],
    },
    {
      name: "Transition",
      set: "Once top speed is reached, shift into the full race stroke over 3–5 strokes rather than changing in one stroke. Repeat the transition separately before joining the full sequence.",
      objective: "Move smoothly from acceleration to race rhythm without disrupting timing.",
      cues: ["Build into race stroke", "Change together", "Keep the load"],
    },
  ],
};

const DIAGNOSTICS: Diagnostic[] = [
  { issue: "The boat feels unstable or paddlers are bracing", drill: drillPools.Stability[1], why: "Sectional work isolates where hull movement begins without asking the crew to add power." },
  { issue: "The catch is splashy, shallow, or rushed", drill: drillPools.Catch[0], why: "Catch and Pull separates blade entry from pressure so the crew can feel a fully buried blade." },
  { issue: "Paddlers are reaching with arms instead of rotating", drill: { name: "Rotation — Using the Body", set: "Model the setup without paddles. Hold the paddle at mid-shaft and rotate from the hips while keeping a long spine. Add a small hinge toward the water, then return to normal strokes.", objective: "Replace arm reach with controlled hip rotation and a stable body shape.", cues: ["Turn from the hips"] }, why: "The reduced movement gives paddlers a clear body-first sensation before the full stroke returns." },
  { issue: "The blade enters at an angle or spears forward", drill: { name: "Angled Entry Correction", set: "Compare both hands at setup. Reach equally through top and bottom arms so the paddle enters nearly vertical, then take short controlled sets.", objective: "Correct negative entry angle and improve blade placement.", cues: ["Equal hands"] }, why: "Equal hand reach gives the paddle a cleaner, more vertical path into the water." },
  { issue: "The crew is out of time", drill: drillPools.Endurance[1], why: "Part Paddling makes timing differences visible in small sections before rebuilding the whole boat." },
  { issue: "Recovery is rushed and the boat will not glide", drill: drillPools["Exit & Recovery"][1], why: "Hang Time removes unnecessary recovery speed and lets paddlers feel when the hull runs freely." },
  { issue: "The paddle swings away from the boat", drill: { name: "Paddle Path Correction", set: "Keep the top hand up and in front of the face. Keep the bottom-hand thumb close to the side of the boat through short controlled strokes.", objective: "Keep the paddle path compact and aligned with the hull.", cues: ["Top hand in front"] }, why: "A compact hand path reduces lateral movement and makes the recovery easier to time." },
  { issue: "Power is coming mostly from the arms", drill: drillPools.Power[0], why: "The progressive body sequence lets paddlers compare arm effort with whole-body force transfer." },
  { issue: "Exits are late or shovelling water", drill: drillPools["Exit & Recovery"][0], why: "The downward-and-outward exit removes the negative blade angle before it disrupts recovery timing." },
  { issue: "Paddlers lunge and drop body weight toward the water", drill: { name: "Rotation — Lunging", set: "Watch for arm reach followed by the body falling toward the water without hip or waist rotation. Rebuild the reach from the hips with the outside arm parallel to the water and gunnel, using short controlled sets.", objective: "Replace a falling reach with controlled rotation and core support.", cues: ["Rotate, do not fall"] }, why: "Naming the fall separates real rotation from body weight dropping, so the paddler can feel the difference." },
  { issue: "Paddlers over-rotate, with the top arm bent or behind the head", drill: { name: "Over Rotation", set: "Check core position and rotation at the hips. Keep the arms from following too far behind the body so the paddle does not hit the boat before entry. Take short sets at a controlled rate.", objective: "Find a controlled amount of rotation that still sets up a clean entry.", cues: ["Control rotation"] }, why: "Limiting rotation to what the hips can control keeps the entry clean and the top arm in front." },
  { issue: "Paddlers cannot feel where their rotation should stop", drill: { name: "Hand on Your Back", set: "Even-numbered paddlers hold a hand behind the paddler ahead at the upright point. Paddlers take strokes without their back touching the hand behind them, then swap.", objective: "Give paddlers a physical marker for the end of rotation.", cues: ["Stop before you hit"] }, why: "Touch feedback shows over-rotation more clearly than verbal cues alone." },
  { issue: "The top hand drifts away from the body", drill: { name: "Hand on Forehead", set: "The paddler puts the top hand on the forehead and keeps it there through the stroke. This exaggerates an over-bent top arm so the paddler feels what not to do, then returns to a normal grip.", objective: "Make a poor top-arm shape obvious so the paddler can correct it.", cues: ["Notice the bad shape"] }, why: "Exaggerating the fault briefly makes the correct top-arm position easier to find." },
];

function defaultInterval(focus: Focus, crew: Crew): IntervalPlan {
  const targetRate = focus === "Speed" ? 69 : focus === "Power" ? 66 : focus === "Endurance" ? 62 : 58;
  const targetRpe = focus === "Speed" ? 8 : focus === "Power" ? 7 : focus === "Endurance" ? 6 : 5;
  return {
    unit: "time",
    work: focus === "Speed" ? 30 : focus === "Power" ? 45 : 180,
    recoverySeconds: focus === "Speed" ? 60 : focus === "Power" ? 75 : 60,
    repetitions: focus === "Speed" ? 6 : focus === "Power" ? 6 : 4,
    targetRate: crew === "Foundational" ? Math.max(48, targetRate - 6) : targetRate,
    targetRpe,
    paceSecondsPer100m: crew === "Performance" ? 52 : crew === "Mixed" ? 60 : 70,
    stopCondition: "Stop the interval when timing, blade depth, or hull control breaks for three strokes.",
  };
}

function estimatedWorkSeconds(plan: IntervalPlan) {
  if (plan.unit === "time") return plan.work;
  if (plan.unit === "strokes") return plan.targetRate > 0 ? plan.work / plan.targetRate * 60 : 0;
  return plan.work / 100 * plan.paceSecondsPer100m;
}

function intervalTotalSeconds(plan: IntervalPlan) {
  return Math.max(0, plan.repetitions * estimatedWorkSeconds(plan) + Math.max(0, plan.repetitions - 1) * plan.recoverySeconds);
}

function intervalSet(plan: IntervalPlan, festivalWeeks: number) {
  const workLabel = plan.unit === "time" ? `${plan.work} seconds` : plan.unit === "strokes" ? `${plan.work} strokes` : `${plan.work} m`;
  const specificity = festivalWeeks <= 1 ? "Keep every repetition exact; stop before quality fades." : festivalWeeks <= 3 ? "Use the intended race rhythm without turning this into a full race simulation." : "Build capacity around the selected quality.";
  return `${plan.repetitions} × ${workLabel} at ${plan.targetRate} spm and RPE ${plan.targetRpe}, with ${plan.recoverySeconds} seconds easy between repetitions. ${plan.stopCondition} ${specificity}`;
}

function mainSet(focus: Focus, festivalWeeks: number, intervalPlan: IntervalPlan) {
  if (focus === "Stability") {
    return `${intervalSet(intervalPlan, festivalWeeks)} Between repetitions, reset posture and a quiet hull.`;
  }
  if (focus === "Technique") {
    return `${intervalSet(intervalPlan, festivalWeeks)} Use the first 10 strokes of every repetition to confirm blade lock, body connection, and a clean exit.`;
  }
  if (focus === "Endurance") {
    return `${intervalSet(intervalPlan, festivalWeeks)} The crew must keep the same catch, pressure, exit/recovery, and stroke length from the first stroke to the last.`;
  }
  return intervalSet(intervalPlan, festivalWeeks);
}

function resolveDrills(focus: Focus, emphasis: Emphasis, variation: number, count: number, pinnedDrill: Drill | null) {
  const poolKey = emphasis === "Auto" ? focus : emphasis === "Connection" ? "Technique" : emphasis === "Timing" ? "Endurance" : emphasis;
  const options = drillPools[poolKey];
  const rotated = Array.from({ length: options.length }, (_, index) => options[(variation + index) % options.length]);
  const choices = pinnedDrill ? [pinnedDrill, ...rotated.filter((drill) => drill.name !== pinnedDrill.name)] : rotated;
  return choices.slice(0, Math.min(count, choices.length));
}

function normalizeFocus(focus: Focus | LegacyFocus): Focus {
  if (focus === "Connection") return "Technique";
  if (focus === "Timing") return "Endurance";
  return focus;
}

function buildSession(
  focus: Focus,
  duration: number,
  crew: Crew,
  festivalWeeks: number,
  emphasis: Emphasis,
  variation: number,
  intervalPlan: IntervalPlan,
  pinnedDrill: Drill | null,
): SessionBlock[] {
  const warmUp = duration <= 60 ? 9 : duration <= 90 ? 12 : 15;
  const drillCount = duration <= 60 ? 2 : 3;
  const drillMinutes = duration <= 60 ? 14 : duration <= 75 ? 18 : duration <= 90 ? 21 : 27;
  const cooldown = duration <= 60 ? 6 : duration <= 90 ? 8 : 10;
  const raceNeeded = emphasis === "Starts";
  const race = raceNeeded ? (duration <= 60 ? 8 : duration <= 90 ? 12 : 16) : 0;
  const mainMinutes = duration - warmUp - drillMinutes - cooldown - race;
  const drills = resolveDrills(focus, emphasis, variation, drillCount, pinnedDrill);
  const baseDrillMinutes = Math.floor(drillMinutes / drills.length);
  const extraDrillMinutes = drillMinutes % drills.length;
  const easy = Math.max(3, Math.round(warmUp * 0.35));
  const activation = 2;
  const boatFeel = warmUp - easy - activation;
  const crewPrefix = crew === "Foundational" ? "Controlled" : crew === "Mixed" ? "Progressive" : "Performance";

  const blocks: SessionBlock[] = [
    {
      id: "warmup",
      name: "Warm-up",
      detail: "Activation + boat feel",
      minutes: warmUp,
      icon: "↗",
      objective: "Raise body temperature, settle the hull, and establish one relaxed crew rhythm.",
      set: `${activation} min mobility and posture reset; ${easy} min easy continuous paddle; ${boatFeel} min alternating 10 build strokes with 20 easy strokes.`,
      cues: ["Tall posture"],
    },
  ];

  drills.forEach((drill, index) => {
    blocks.push({
      id: `drill-${index + 1}`,
      name: `Drill ${index + 1}`,
      detail: drill.name,
      minutes: baseDrillMinutes + (index < extraDrillMinutes ? 1 : 0),
      icon: "◒",
      objective: drill.objective,
      set: drill.set,
      cues: drill.cues.slice(0, 1),
    });
  });

  blocks.push({
      id: "main",
      name: "Main set",
      detail: `${crewPrefix} ${focusCopy[focus].main.toLowerCase()}`,
      minutes: mainMinutes,
      icon: "⌁",
      objective: focus === "Stability" ? "Maintain balance and posture while the boat is moving." : focus === "Technique" ? "Transfer pressure cleanly through a repeatable stroke sequence." : focus === "Endurance" ? "Hold efficient technique and one crew rhythm as duration increases." : focus === "Power" ? "Increase force per stroke while protecting connection and crew timing." : "Reach race rate without trading away connection, timing, or clean exits.",
      set: mainSet(focus, festivalWeeks, intervalPlan),
      cues: [focusCopy[focus].cue],
    });

  if (raceNeeded) {
    blocks.push({
      id: "race",
      name: "Race execution",
      detail: festivalWeeks === 0 ? "Start sequence + full race plan" : "Start sequence + controlled execution",
      minutes: race,
      icon: "⚑",
      objective: "Rehearse the calls and transitions the crew must execute automatically on race day.",
      set: duration >= 90 ? "Join the three start phases into 3 complete starts using 5–5–5–10–3. If festival week is selected, finish with up to 2 × 200 m controlled race executions with full recovery; otherwise stop after the start work." : "Join the three start phases into 3 complete starts using 5–5–5–10–3. Add one 200 m execution only if the crew needs it and technique remains clean.",
      cues: ["First five: place and load"],
    });
  }

  blocks.push({
    id: "cooldown",
    name: "Cool-down",
    detail: "Easy paddle + mobility",
    minutes: cooldown,
    icon: "⌄",
    objective: "Lower effort gradually and leave the crew with the session's best technical feeling.",
    set: `${Math.max(4, cooldown - 2)} min easy continuous paddle, then 2 min shoulder, hip, and thoracic mobility at the dock.`,
    cues: ["Long and quiet"],
  });

  return blocks;
}

// Event handlers only: kept outside the component so render stays pure.
const timestampId = () => String(Date.now());

function PaddleMark() {
  return <span className="paddle-mark" aria-hidden="true"><span /></span>;
}

function downloadJson(filename: string, data: unknown) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" }));
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

type BackupEnvelope = {
  version: number;
  exportedAt: string;
  data?: Record<string, string>;
  encrypted?: true;
  algorithm?: "AES-GCM";
  iterations?: number;
  salt?: string;
  iv?: string;
  ciphertext?: string;
};

const allowedBackupKey = (key: string) => key.startsWith("kdbc-") || key.startsWith("dragonboat-");

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return window.btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = window.atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function asArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function deriveBackupKey(passphrase: string, salt: Uint8Array, iterations: number) {
  const material = await window.crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return window.crypto.subtle.deriveKey({ name: "PBKDF2", salt: asArrayBuffer(salt), iterations, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function encryptBackup(data: Record<string, string>, passphrase: string): Promise<BackupEnvelope> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const iterations = 250_000;
  const key = await deriveBackupKey(passphrase, salt, iterations);
  const ciphertext = await window.crypto.subtle.encrypt({ name: "AES-GCM", iv: asArrayBuffer(iv) }, key, new TextEncoder().encode(JSON.stringify(data)));
  return { version: DATA_SCHEMA_VERSION, exportedAt: new Date().toISOString(), encrypted: true, algorithm: "AES-GCM", iterations, salt: bytesToBase64(salt), iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) };
}

async function readBackupEnvelope(parsed: BackupEnvelope) {
  if (!parsed || typeof parsed !== "object" || !Number.isInteger(parsed.version) || parsed.version < 1 || parsed.version > DATA_SCHEMA_VERSION) throw new Error("Unsupported backup version.");
  let data: unknown = parsed.data;
  if (parsed.encrypted) {
    if (parsed.algorithm !== "AES-GCM" || !parsed.iterations || !parsed.salt || !parsed.iv || !parsed.ciphertext) throw new Error("Encrypted backup metadata is incomplete.");
    const passphrase = window.prompt("Enter the passphrase for this encrypted backup") ?? "";
    if (!passphrase) throw new Error("A passphrase is required.");
    const key = await deriveBackupKey(passphrase, base64ToBytes(parsed.salt), parsed.iterations);
    const plaintext = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv: asArrayBuffer(base64ToBytes(parsed.iv)) }, key, asArrayBuffer(base64ToBytes(parsed.ciphertext)));
    data = JSON.parse(new TextDecoder().decode(plaintext));
  }
  return validateBackupData(data);
}

function ThemePicker({ theme, onChange }: { theme: ConsoleTheme; onChange: (theme: ConsoleTheme) => void }) {
  return (
    <div className="theme-picker" role="group" aria-label="Console colour theme">
      {([
        ["dark", "Dark", "Performance navy"],
        ["light", "Light", "Club white"],
        ["neo", "Neo", "Modern minimal"],
      ] as [ConsoleTheme, string, string][]).map(([value, label, description]) => (
        <button aria-pressed={theme === value} className={theme === value ? "active" : ""} key={value} onClick={() => onChange(value)} title={description} type="button">
          <i className={`theme-swatch theme-swatch-${value}`} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export default function Home() {
  const [module, setModule] = useState<"training" | "boats">("training");
  const [focus, setFocus] = useState<Focus>("Stability");
  const [duration, setDuration] = useState(90);
  const [crew, setCrew] = useState<Crew>("Performance");
  const [festivalWeeks, setFestivalWeeks] = useState(3);
  const [emphasis, setEmphasis] = useState<Emphasis>("Auto");
  const [variation, setVariation] = useState(0);
  const [notes, setNotes] = useState("");
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [printOpen, setPrintOpen] = useState(false);
  const [printVariant, setPrintVariant] = useState<TrainingPrintVariant | null>(null);
  const [exportingPrint, setExportingPrint] = useState<PrintExportFormat | null>(null);
  const [printTitle, setPrintTitle] = useState("Stability Practice");
  const [printDate, setPrintDate] = useState(new Date().toISOString().slice(0, 10));
  const [trainingDisplay, setTrainingDisplay] = useState<TrainingDisplay>("builder");
  const [theme, setTheme] = useState<ConsoleTheme>("light");
  const [loadedBlocks, setLoadedBlocks] = useState<SessionBlock[] | null>(null);
  const [loadedPlanTitle, setLoadedPlanTitle] = useState("");
  const [sessionTitle, setSessionTitle] = useState("Stability Practice");
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [intervalPlan, setIntervalPlan] = useState<IntervalPlan>(() => defaultInterval("Stability", "Performance"));
  const [diagnosticKey, setDiagnosticKey] = useState("");
  const [pinnedDrill, setPinnedDrill] = useState<Drill | null>(null);
  const [reviews, setReviews] = useState<PracticeReview[]>([]);
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus>("completed");
  const [actualRpe, setActualRpe] = useState(6);
  const [actualRate, setActualRate] = useState("");
  const [reviewConditions, setReviewConditions] = useState("");
  const [revisit, setRevisit] = useState("");
  const [drillUsed, setDrillUsed] = useState("");
  const [drillEffectiveness, setDrillEffectiveness] = useState<number | null>(null);
  const [trainingHydrated, setTrainingHydrated] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [editingReviewId, setEditingReviewId] = useState("");
  const season = useMemo(() => seasonContext(sessionDate), [sessionDate]);
  const lastDialogTrigger = useRef<HTMLElement | null>(null);
  const dialogWasOpen = useRef(false);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("kdbc-console-theme");
    if (savedTheme !== "dark" && savedTheme !== "light" && savedTheme !== "neo") return;
    const frame = window.requestAnimationFrame(() => setTheme(savedTheme));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const closeOverlays = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLibraryOpen(false);
        setPrintOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
      if (!dialog) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable.at(-1) as HTMLElement;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", closeOverlays);
    return () => window.removeEventListener("keydown", closeOverlays);
  }, []);

  useEffect(() => {
    const open = libraryOpen || printOpen;
    if (open && !dialogWasOpen.current) lastDialogTrigger.current = document.activeElement as HTMLElement;
    if (!open && dialogWasOpen.current) window.requestAnimationFrame(() => lastDialogTrigger.current?.focus());
    dialogWasOpen.current = open;
  }, [libraryOpen, printOpen]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const activeSessionId = migrateLegacySession(window.localStorage);
        setSessionId(activeSessionId);
        const draft = JSON.parse(window.localStorage.getItem("kdbc-active-session-v2") ?? "null") as (SavedPlan & { title?: string }) | null;
        if (draft) {
          const normalizedFocus = normalizeFocus(draft.focus);
          setFocus(normalizedFocus);
          setDuration(draft.duration);
          setCrew(draft.crew);
          setFestivalWeeks(draft.festivalWeeks);
          setEmphasis(draft.emphasis);
          setVariation(draft.variation ?? 0);
          setNotes(draft.notes ?? "");
          setIntervalPlan(draft.intervalPlan ?? defaultInterval(normalizedFocus, draft.crew));
          setSessionTitle(draft.title || `${normalizedFocus} Practice`);
          setSessionDate(draft.sessionDate || new Date().toISOString().slice(0, 10));
          if (draft.blocks?.length) {
            setLoadedBlocks(draft.blocks);
            setLoadedPlanTitle(draft.title || `${normalizedFocus} Practice`);
          }
        }
        const storedReviews = JSON.parse(window.localStorage.getItem("kdbc-practice-reviews-v1") ?? "[]") as (PracticeReview & { sessionId?: string })[];
        setReviews(storedReviews.map((review) => ({ ...review, sessionId: review.sessionId || activeSessionId, drillUsed: review.drillUsed || "", drillEffectiveness: review.drillEffectiveness ?? null })));
        window.localStorage.setItem("kdbc-data-schema-version", String(DATA_SCHEMA_VERSION));
      } catch {
        window.localStorage.removeItem("kdbc-active-session-v2");
      }
      setTrainingHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const generatedSession = useMemo(
    () => buildSession(focus, duration, crew, festivalWeeks, emphasis, variation, intervalPlan, pinnedDrill),
    [focus, duration, crew, festivalWeeks, emphasis, variation, intervalPlan, pinnedDrill],
  );
  const session = loadedBlocks ?? generatedSession;
  const total = session.reduce((sum, block) => sum + block.minutes, 0);
  const mainMinutes = session.find((block) => block.id === "main")?.minutes ?? 0;
  const intervalMinutes = intervalTotalSeconds(intervalPlan) / 60;
  const selectedDiagnostic = DIAGNOSTICS.find((item) => item.issue === diagnosticKey) ?? null;
  const selectedDiagnosticHistory = selectedDiagnostic ? reviews.filter((review) => review.drillUsed === selectedDiagnostic.drill.name && review.drillEffectiveness !== null) : [];
  const editingReview = reviews.find((review) => review.id === editingReviewId) ?? null;
  const nextPractice = useMemo(() => {
    if (!reviews.length) return `Begin with ${focus} and record the post-practice result.`;
    const ordered = [...reviews].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    const latest = ordered[0];
    if (latest.status !== "completed" || latest.revisit.trim()) return `Repeat ${latest.focus} and address: ${latest.revisit || "the modified session conditions"}.`;
    if (latest.actualRpe >= 9) return `Repeat ${latest.focus} at a more sustainable load; the latest actual RPE was ${latest.actualRpe}.`;
    const consecutive = ordered.slice(0, 2);
    const twoClean = consecutive.length === 2 && consecutive.every((item) => item.focus === latest.focus && item.status === "completed" && !item.revisit.trim() && item.actualRpe <= 8);
    if (!twoClean) return `Repeat ${latest.focus} once more to confirm the quality is stable in consecutive sessions.`;
    const next = FOCUSES[Math.min(PHASE_POSITION[latest.focus] + 1, FOCUSES.length - 1)];
    return next === latest.focus ? "Maintain Speed while rotating technical emphasis." : `Progress to ${next}; continue timing as a standard throughout the session.`;
  }, [focus, reviews]);

  useEffect(() => {
    if (!trainingHydrated) return;
    window.localStorage.setItem("kdbc-active-session-v2", JSON.stringify({
      id: "active-session",
      title: sessionTitle,
      savedAt: new Date().toISOString(),
      sessionDate,
      focus,
      duration,
      crew,
      festivalWeeks,
      emphasis,
      variation,
      notes,
      blocks: session,
      intervalPlan,
    } satisfies SavedPlan));
    if (sessionId) updateSession(window.localStorage, sessionId, {
      title: sessionTitle,
      date: sessionDate,
      training: { focus, duration, crew, festivalWeeks, emphasis, variation, blocks: session, intervalPlan },
      coachNotes: notes,
    });
  }, [crew, duration, emphasis, festivalWeeks, focus, intervalPlan, notes, session, sessionDate, sessionId, sessionTitle, trainingHydrated, variation]);

  function clearLoadedPractice() {
    setLoadedBlocks(null);
    setLoadedPlanTitle("");
  }

  function updateFocus(next: Focus) {
    clearLoadedPractice();
    setFocus(next);
    setSessionTitle(`${next} Practice`);
    setIntervalPlan(defaultInterval(next, crew));
    setPinnedDrill(null);
  }

  function updateDuration(next: number) {
    clearLoadedPractice();
    setDuration(next);
  }

  function updateCrew(next: Crew) {
    clearLoadedPractice();
    setCrew(next);
    setIntervalPlan(defaultInterval(focus, next));
  }

  function updateFestivalWeeks(next: number) {
    clearLoadedPractice();
    setFestivalWeeks(next);
  }

  function applySeasonCalendar() {
    if (season.stage !== "water") return;
    clearLoadedPractice();
    if (season.plan.focus !== focus) updateFocus(season.plan.focus);
    const rateCap = plannedRateCap(season.plan.rate);
    const defaultRate = defaultInterval(season.plan.focus, crew).targetRate;
    const targetRate = rateCap === null ? defaultRate : Math.min(defaultRate, rateCap);
    setIntervalPlan((current) => ({ ...current, targetRate }));
    if (season.nextFestival) setFestivalWeeks(snapFestivalWeeks(season.nextFestival.weeksAway, WEEKS));
    showNotice(`Set to water week ${season.week}: ${season.plan.focus} at ${targetRate} spm`);
  }

  function updateEmphasis(next: Emphasis) {
    clearLoadedPractice();
    setEmphasis(next);
  }

  function updateInterval(patch: Partial<IntervalPlan>) {
    clearLoadedPractice();
    setIntervalPlan((current) => ({ ...current, ...patch }));
  }

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2200);
  }

  function generateSession() {
    clearLoadedPractice();
    setVariation((value) => value + 1);
    window.setTimeout(() => document.getElementById("full-plan")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  function openLibrary() {
    const saved = JSON.parse(window.localStorage.getItem("dragonboat-plans") ?? "[]") as SavedPlan[];
    setSavedPlans(saved);
    setLibraryOpen(true);
  }

  function savePlan() {
    const saved = JSON.parse(window.localStorage.getItem("dragonboat-plans") ?? "[]") as SavedPlan[];
    const plan: SavedPlan = {
      id: timestampId(),
      sessionId,
      title: sessionTitle,
      savedAt: new Date().toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }),
      focus,
      duration,
      crew,
      festivalWeeks,
      emphasis,
      variation,
      notes,
      blocks: session,
      intervalPlan,
      sessionDate,
    };
    const next = [plan, ...saved].slice(0, 20);
    window.localStorage.setItem("dragonboat-plans", JSON.stringify(next));
    setSavedPlans(next);
    showNotice("Practice saved on this device");
  }

  function loadPlan(plan: SavedPlan) {
    const nextSessionId = plan.sessionId || newSessionId();
    setSessionId(nextSessionId);
    setFocus(normalizeFocus(plan.focus));
    setDuration(plan.duration);
    setCrew(plan.crew);
    setFestivalWeeks(plan.festivalWeeks);
    setEmphasis(plan.emphasis);
    setNotes(plan.notes);
    setVariation(plan.variation ?? 0);
    setLoadedBlocks(plan.blocks ?? null);
    setLoadedPlanTitle(plan.title || `${normalizeFocus(plan.focus)} Practice`);
    setSessionTitle(plan.title || `${normalizeFocus(plan.focus)} Practice`);
    setSessionDate(plan.sessionDate || new Date().toISOString().slice(0, 10));
    setIntervalPlan(plan.intervalPlan ?? defaultInterval(normalizeFocus(plan.focus), plan.crew));
    setLibraryOpen(false);
    updateSession(window.localStorage, nextSessionId, { title: plan.title || `${normalizeFocus(plan.focus)} Practice`, date: plan.sessionDate || new Date().toISOString().slice(0, 10), training: plan, coachNotes: plan.notes });
    showNotice("Saved practice loaded");
  }

  function storePlans(next: SavedPlan[]) {
    window.localStorage.setItem("dragonboat-plans", JSON.stringify(next));
    setSavedPlans(next);
  }

  function renamePlan(plan: SavedPlan) {
    const title = window.prompt("Rename saved practice", plan.title || `${normalizeFocus(plan.focus)} Practice`)?.trim();
    if (!title) return;
    storePlans(savedPlans.map((item) => item.id === plan.id ? { ...item, title } : item));
  }

  function duplicatePlan(plan: SavedPlan) {
    const copy = { ...structuredClone(plan), id: String(Date.now()), title: `${plan.title || `${normalizeFocus(plan.focus)} Practice`} copy`, savedAt: new Date().toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) };
    storePlans([copy, ...savedPlans].slice(0, 20));
  }

  function deletePlan(id: string) {
    storePlans(savedPlans.filter((plan) => plan.id !== id));
  }

  function applyDiagnostic() {
    if (!selectedDiagnostic) return;
    clearLoadedPractice();
    setPinnedDrill(selectedDiagnostic.drill);
    showNotice(`${selectedDiagnostic.drill.name} added to this practice`);
  }

  function resetReviewForm() {
    setEditingReviewId("");
    setReviewStatus("completed");
    setActualRpe(6);
    setActualRate("");
    setReviewConditions("");
    setRevisit("");
    setDrillUsed("");
    setDrillEffectiveness(null);
  }

  function saveReview() {
    // An edited review keeps its own session, date and focus. The practice being planned is left alone.
    const original = reviews.find((item) => item.id === editingReviewId);
    const review: PracticeReview = {
      id: original?.id ?? timestampId(),
      sessionId: original?.sessionId ?? sessionId,
      sessionTitle: original?.sessionTitle ?? sessionTitle,
      sessionDate: original?.sessionDate ?? sessionDate,
      focus: original?.focus ?? focus,
      status: reviewStatus,
      actualRpe,
      actualRate: Number(actualRate) > 0 ? Number(actualRate) : null,
      targetRate: original ? original.targetRate ?? null : intervalPlan.targetRate,
      conditions: reviewConditions.trim(),
      revisit: revisit.trim(),
      drillUsed,
      drillEffectiveness,
      savedAt: original?.savedAt ?? new Date().toISOString(),
    };
    const next = original ? reviews.map((item) => item.id === original.id ? review : item) : [review, ...reviews].slice(0, 50);
    setReviews(next);
    window.localStorage.setItem("kdbc-practice-reviews-v1", JSON.stringify(next));
    if (review.sessionId) attachReview(window.localStorage, review.sessionId, review, review.conditions);
    resetReviewForm();
    showNotice(original ? "Practice review updated" : "Post-practice review saved");
  }

  function editReview(review: PracticeReview) {
    setEditingReviewId(review.id);
    setReviewStatus(review.status);
    setActualRpe(review.actualRpe);
    setActualRate(review.actualRate ? String(review.actualRate) : "");
    setReviewConditions(review.conditions);
    setRevisit(review.revisit);
    setDrillUsed(review.drillUsed);
    setDrillEffectiveness(review.drillEffectiveness);
    document.getElementById("practice-review-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function deleteReview(id: string) {
    if (!window.confirm("Delete this practice review?")) return;
    const next = reviews.filter((review) => review.id !== id);
    setReviews(next);
    window.localStorage.setItem("kdbc-practice-reviews-v1", JSON.stringify(next));
    if (editingReviewId === id) resetReviewForm();
    showNotice("Practice review deleted");
  }

  function startNewSession() {
    const id = newSessionId();
    setSessionId(id);
    const date = new Date().toISOString().slice(0, 10);
    setSessionDate(date);
    setSessionTitle(`${focus} Practice`);
    setLoadedBlocks(null);
    setLoadedPlanTitle("");
    setNotes("");
    resetReviewForm();
    updateSession(window.localStorage, id, { title: `${focus} Practice`, date });
    showNotice("New session started");
  }

  async function copyPlan() {
    const text = [
      `${focus.toUpperCase()} PRACTICE — ${duration} MIN — ${crew.toUpperCase()} CREW`,
      `Festival: ${festivalWeeks === 0 ? "race day" : `${festivalWeeks} weeks away`} | Emphasis: ${emphasisLabel(emphasis)}`,
      "",
      ...session.flatMap((block, index) => [
        `${index + 1}. ${block.name.toUpperCase()} — ${block.minutes} min`,
        block.objective,
        `Set: ${block.set}`,
        `Cues: ${block.cues.join(" • ")}`,
        "",
      ]),
      notes ? `Coach notes: ${notes}` : "",
    ].join("\n");
    await navigator.clipboard.writeText(text);
    showNotice("Practice copied");
  }

  function openPrintOptions() {
    setPrintTitle(sessionTitle);
    setPrintDate(sessionDate);
    setPrintOpen(true);
  }

  function printTrainingPlan(variant: TrainingPrintVariant) {
    setPrintVariant(variant);
    setPrintOpen(false);
    window.setTimeout(() => window.print(), 80);
  }

  async function exportTrainingPlan(variant: TrainingPrintVariant, format: PrintExportFormat) {
    if (exportingPrint) return;
    setPrintVariant(variant);
    setPrintOpen(false);
    setExportingPrint(format);
    try {
      const { exportPrintPages } = await import("./print-export");
      const pageCount = await exportPrintPages({
        filename: `${printTitle || `${focus} Practice`}-${variant}`,
        format,
        orientation: "portrait",
        pageSelector: ".training-print-page",
      });
      showNotice(`${format.toUpperCase()} saved, ${pageCount} page${pageCount === 1 ? "" : "s"}`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : `Could not create the ${format.toUpperCase()}`);
    } finally {
      setExportingPrint(null);
    }
  }

  function changeTheme(nextTheme: ConsoleTheme) {
    setTheme(nextTheme);
    window.localStorage.setItem("kdbc-console-theme", nextTheme);
  }

  function exportWorkspaceData() {
    const keys = Object.keys(window.localStorage).filter((key) => key.startsWith("kdbc-") || key.startsWith("dragonboat-")).sort();
    const data = Object.fromEntries(keys.map((key) => [key, window.localStorage.getItem(key)]));
    downloadJson(`kdbc-coach-tools-backup-${new Date().toISOString().slice(0, 10)}.json`, {
      version: DATA_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data,
    });
    showNotice("Backup downloaded");
  }

  async function exportEncryptedWorkspaceData() {
    const passphrase = window.prompt("Create a passphrase for this encrypted backup (at least 10 characters)") ?? "";
    if (passphrase.length < 10) {
      showNotice("Use a passphrase with at least 10 characters");
      return;
    }
    const keys = Object.keys(window.localStorage).filter(allowedBackupKey).sort();
    const data = Object.fromEntries(keys.map((key) => [key, window.localStorage.getItem(key) ?? ""]));
    const envelope = await encryptBackup(data, passphrase);
    downloadJson(`kdbc-coach-tools-encrypted-${new Date().toISOString().slice(0, 10)}.json`, envelope);
    showNotice("Encrypted backup downloaded");
  }

  async function importWorkspaceData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as BackupEnvelope;
      const data = await readBackupEnvelope(parsed);
      if (!window.confirm("Replace the current device workspace with this validated backup?")) return;
      // An older backup has no time trials or stroke reviews. Keep the ones on this device instead of erasing them.
      const kept = [TIME_TRIALS_KEY, STROKE_REVIEWS_KEY].filter((key) => !(key in data));
      Object.keys(window.localStorage).filter((key) => allowedBackupKey(key) && !kept.includes(key)).forEach((key) => window.localStorage.removeItem(key));
      Object.entries(data).forEach(([key, value]) => window.localStorage.setItem(key, value));
      showNotice("Backup restored. Reloading…");
      window.setTimeout(() => window.location.reload(), 450);
    } catch (reason) {
      showNotice(reason instanceof Error ? reason.message : "Backup could not be restored");
    }
  }

  function clearPrivateData() {
    if (!window.confirm("Clear roster, saved practices, practice reviews, time trials, saved lineups, Stroke Review history, drafts, and display preferences from this device?")) return;
    Object.keys(window.localStorage).filter((key) => key.startsWith("kdbc-") || key.startsWith("dragonboat-")).forEach((key) => window.localStorage.removeItem(key));
    window.location.reload();
  }

  const detailedPrintPages = Array.from({ length: Math.ceil(session.length / 3) }, (_, pageIndex) => session.slice(pageIndex * 3, pageIndex * 3 + 3));

  return (
    <main className={`app-shell theme-${theme} training-display-${trainingDisplay}`}>
      <header className="topbar">
        <button className="brand brand-button" onClick={() => setModule("training")} type="button" aria-label="Dragon Boat Training Builder home">
          <span className="brand-logo-frame">
            <img className="brand-logo" src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/kdbc-logo.jpeg`} alt="Kingston Dragon Boat Club" />
          </span>
          <span className="brand-title">Coach Tools</span>
        </button>
        <nav className="module-nav" aria-label="Coach tools">
          <button className={module === "training" ? "active" : ""} onClick={() => setModule("training")} type="button">Training Builder</button>
          <button className={module === "boats" ? "active" : ""} onClick={() => setModule("boats")} type="button">Boat Planner</button>
        </nav>
        {module === "training" ? <button className="saved-button" onClick={openLibrary} type="button" aria-label="Open saved practices"><span aria-hidden="true">▱</span> Saved practices</button> : <span className="device-badge">⌂ Device-only data</span>}
        <div className="data-actions" aria-label="Device data controls">
          <button onClick={exportWorkspaceData} type="button">Export data</button>
          <button onClick={exportEncryptedWorkspaceData} type="button">Encrypted backup</button>
          <label>Restore<input accept="application/json,.json" onChange={importWorkspaceData} type="file" /></label>
          <button onClick={clearPrivateData} type="button">Clear</button>
        </div>
        <div className="coach-avatar" title="Coach Nico" aria-label="Coach Nico">NS</div>
      </header>

      {module === "boats" ? <BoatPlanner onThemeChange={changeTheme} sessionDate={sessionDate} sessionId={sessionId} sessionTitle={sessionTitle} theme={theme} /> : <>

      <section className="display-switcher-wrap" aria-label="Training console display">
        <div className="display-switcher-copy"><span>Display</span><strong>Training console</strong></div>
        <div className="display-switcher" role="group" aria-label="Training console display options">
          {([
            ["builder", "Full builder", "Inputs + plan"],
            ["timeline", "Timeline", "Fast overview"],
            ["cards", "Coach cards", "Detailed blocks"],
            ["compact", "Compact", "Tablet / dock"],
          ] as [TrainingDisplay, string, string][]).map(([value, label, description]) => (
            <button aria-pressed={trainingDisplay === value} className={trainingDisplay === value ? "active" : ""} key={value} onClick={() => setTrainingDisplay(value)} type="button"><strong>{label}</strong><small>{description}</small></button>
          ))}
        </div>
        <ThemePicker onChange={changeTheme} theme={theme} />
      </section>

      <section className="builder-grid" id="builder">
        <div className="builder-panel">
          <div className="intro">
            <p className="eyebrow">Practice design console</p>
            <h1>Build today&apos;s practice</h1>
            <p>Plan the session, coach one cue at a time, and record what the crew actually completed.</p>
          </div>

          <div className="session-identity">
            <label><span>Session name</span><input onChange={(event) => setSessionTitle(event.target.value)} value={sessionTitle} /></label>
            <label><span>Practice date</span><input onChange={(event) => setSessionDate(event.target.value)} type="date" value={sessionDate} /></label>
            <button onClick={startNewSession} type="button">+ New session</button>
          </div>

          <div className="phase-ladder" aria-label="Season training progression">
            {FOCUSES.map((item, index) => <button aria-current={focus === item ? "step" : undefined} className={focus === item ? "active" : PHASE_POSITION[item] < PHASE_POSITION[focus] ? "complete" : ""} key={item} onClick={() => updateFocus(item)} type="button"><span>{index + 1}</span><strong>{item}</strong></button>)}
          </div>
          <p className="timing-standard">Timing is coached in every phase; it is a quality standard, not a separate progression phase.</p>

          <div className="quick-controls">
            <label className="control-card">
              <span className="control-heading"><b>Session focus</b><i aria-hidden="true">◎</i></span>
              <span className="select-wrap"><PaddleMark />
                <select aria-label="Session focus" value={focus} onChange={(event) => updateFocus(event.target.value as Focus)}>
                  {FOCUSES.map((item) => <option key={item}>{item}</option>)}
                </select>
              </span>
            </label>
            <label className="control-card">
              <span className="control-heading"><b>Duration</b><i aria-hidden="true">◷</i></span>
              <span className="select-wrap plain">
                <select aria-label="Duration" value={duration} onChange={(event) => updateDuration(Number(event.target.value))}>
                  {DURATIONS.map((item) => <option key={item} value={item}>{item} min</option>)}
                </select>
              </span>
            </label>
            <label className="control-card">
              <span className="control-heading"><b>Crew</b><i aria-hidden="true">♙</i></span>
              <span className="select-wrap plain">
                <select aria-label="Crew" value={crew} onChange={(event) => updateCrew(event.target.value as Crew)}>
                  {CREWS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </span>
            </label>
          </div>

          <section className="festival-card season-card" aria-labelledby="season-calendar-title" aria-live="polite">
            <div className="section-heading">
              <div><h2 id="season-calendar-title">{SEASON_YEAR} season calendar</h2><strong>{
                season.stage === "water" ? `Water week ${season.week} · ${season.plan.phase}`
                : season.stage === "foundation" ? `Winter week ${season.week} · Off water`
                : season.stage === "pre-season" ? `Pre-season · Foundation starts 1 Feb (${Math.ceil(season.daysToFoundation / 7)} weeks)`
                : season.stage === "post-season" ? "After the 2027 calendar"
                : "Pick a practice date"
              }</strong></div>
              <span aria-hidden="true">▤</span>
            </div>
            {season.stage === "water" && <p className="season-detail">{season.plan.theme}. Suggested focus: <b>{season.plan.focus}</b>. Planned rate: {season.plan.rate} spm (race pace {RACE_PACE_SPM}).</p>}
            {season.stage === "foundation" && <p className="season-detail">Paddlers train on their own with the <a href={WINTER_PROGRAM.url} rel="noopener noreferrer" target="_blank">{WINTER_PROGRAM.name}</a>.{season.testWeek ? " Club fitness test week." : ""} Water week 1 starts in {Math.ceil(season.daysToWater / 7)} weeks.</p>}
            {(season.stage === "water" || season.stage === "foundation" || season.stage === "pre-season") && season.nextFestival && <p className="season-detail">Next festival: <b>{season.nextFestival.name}</b>, {formatFestivalDates(season.nextFestival)}{season.nextFestival.tentative ? " (date estimated)" : ""} · {season.nextFestival.underway ? "racing now" : season.nextFestival.daysAway < 7 ? `in ${season.nextFestival.daysAway} day${season.nextFestival.daysAway === 1 ? "" : "s"}` : `in ${season.nextFestival.weeksAway} week${season.nextFestival.weeksAway === 1 ? "" : "s"}`}</p>}
            {season.stage === "water" && <button className="season-apply" onClick={applySeasonCalendar} type="button">Use this week&apos;s focus rate and festival timing</button>}
          </section>

          <div className="festival-card">
            <div className="section-heading">
              <div><h2>Festival proximity</h2><strong>{festivalWeeks === 0 ? "Race day" : `${festivalWeeks} week${festivalWeeks === 1 ? "" : "s"}`}</strong></div>
              <span aria-hidden="true">▦</span>
            </div>
            <input aria-label="Weeks until festival" aria-valuetext={festivalWeeks === 0 ? "Race day" : `${festivalWeeks} weeks until festival`} max={WEEKS.length - 1} min="0" onChange={(event) => updateFestivalWeeks(WEEKS[Number(event.target.value)])} type="range" value={WEEKS.indexOf(festivalWeeks)} />
            <div className="range-labels" aria-hidden="true">
              {WEEKS.map((week) => <span className={festivalWeeks === week ? "selected" : ""} key={week}>{week === 0 ? "Race day" : `${week}w`}</span>)}
            </div>
          </div>

          <aside className="festival-note festival-note-wide">
            <span className="note-icon" aria-hidden="true">▦</span>
            <div>
              <h3>{festivalWeeks === 0 ? "Race-day window" : festivalWeeks <= 3 ? `Festival in ${festivalWeeks} week${festivalWeeks === 1 ? "" : "s"}` : "Development window"}</h3>
              <p>{festivalWeeks <= 3 ? `Keep the ${focus.toLowerCase()} work specific and exact. Race execution is added only when “Starts / Race” is selected below.` : `Build ${focus.toLowerCase()} quality and capacity. Race execution stays out unless you deliberately select it.`}</p>
            </div>
          </aside>

          <section className="interval-builder" aria-labelledby="interval-title">
            <div className="section-heading"><div><p className="eyebrow">Main-set prescription</p><h2 id="interval-title">Editable intervals</h2></div><span className={intervalMinutes <= mainMinutes ? "fit-badge fits" : "fit-badge over"}>{intervalMinutes.toFixed(1)} / {mainMinutes} min</span></div>
            <div className="interval-grid">
              <label><span>Measure</span><select value={intervalPlan.unit} onChange={(event) => updateInterval({ unit: event.target.value as IntervalUnit })}><option value="time">Time (seconds)</option><option value="strokes">Stroke count</option><option value="distance">Distance (m)</option></select></label>
              <label><span>{intervalPlan.unit === "time" ? "Work seconds" : intervalPlan.unit === "strokes" ? "Strokes" : "Distance (m)"}</span><input min="1" onChange={(event) => updateInterval({ work: Math.max(1, Number(event.target.value)) })} type="number" value={intervalPlan.work} /></label>
              <label><span>Repetitions</span><input min="1" max="30" onChange={(event) => updateInterval({ repetitions: Math.max(1, Number(event.target.value)) })} type="number" value={intervalPlan.repetitions} /></label>
              <label><span>Recovery (sec)</span><input min="0" step="5" onChange={(event) => updateInterval({ recoverySeconds: Math.max(0, Number(event.target.value)) })} type="number" value={intervalPlan.recoverySeconds} /></label>
              <label><span>Target rate (spm)</span><input min="35" max="120" onChange={(event) => updateInterval({ targetRate: Math.max(1, Number(event.target.value)) })} type="number" value={intervalPlan.targetRate} /></label>
              <label><span>Target RPE</span><input min="1" max="10" onChange={(event) => updateInterval({ targetRpe: Math.max(1, Math.min(10, Number(event.target.value))) })} type="number" value={intervalPlan.targetRpe} /></label>
              {intervalPlan.unit === "distance" && <label><span>Planning pace / 100 m</span><input min="20" onChange={(event) => updateInterval({ paceSecondsPer100m: Math.max(1, Number(event.target.value)) })} type="number" value={intervalPlan.paceSecondsPer100m} /></label>}
            </div>
            <label className="stop-condition"><span>Technical stop condition</span><input onChange={(event) => updateInterval({ stopCondition: event.target.value })} value={intervalPlan.stopCondition} /></label>
            <p className={intervalMinutes <= mainMinutes ? "fit-note" : "fit-note warning"}>{intervalMinutes <= mainMinutes ? `${(mainMinutes - intervalMinutes).toFixed(1)} minutes remain for setup, feedback, and resets.` : `Shorten the work, recovery, or repetitions by ${(intervalMinutes - mainMinutes).toFixed(1)} minutes to fit the main-set block.`}{intervalPlan.unit === "distance" ? " Distance timing is an estimate using the planning pace shown above." : ""}</p>
          </section>

          <div className="coach-rule"><span>Coach&apos;s rule</span><p>{focusCopy[focus].cue}.</p></div>
          <button className="build-button" onClick={generateSession} type="button"><PaddleMark />Build complete practice</button>
        </div>

        <aside className="summary-card" aria-live="polite">
          <div className="summary-header">
            <div><p className="eyebrow">Live plan</p><h2>Session summary</h2><p>{duration} min <span>•</span> {crew} crew</p></div>
            <span className="quality-badge">Balanced</span>
          </div>
          <ol className="session-timeline">
            {session.map((block, index) => (
              <li key={block.id}><span className="step-number">{index + 1}</span><span className="block-icon" aria-hidden="true">{block.icon}</span><span className="block-copy"><strong>{block.name}</strong><small>{block.detail}</small></span><b>{block.minutes} min</b></li>
            ))}
          </ol>
          <div className="total-row"><span aria-hidden="true">◷</span><strong>Total</strong><b>{total} min</b></div>
        </aside>
      </section>

      <section className="full-plan" id="full-plan">
        <div className="plan-heading">
          <div><p className="eyebrow">Ready to coach</p><h2>{loadedPlanTitle || "Your complete practice"}</h2><p>{loadedBlocks ? "Loaded exactly as saved on this device. Change a setting or rebuild when you want a new version." : "Each practice uses two or three drills from the KDBC cue-card system, followed by one focused main set."}</p></div>
          <div className="plan-actions">
            <button onClick={savePlan} type="button">♡ Save</button>
            <button onClick={copyPlan} type="button">▣ Copy</button>
            <button onClick={openPrintOptions} type="button">▤ Print</button>
          </div>
        </div>

        <div className="emphasis-panel">
          <div><strong>Technical emphasis</strong><span>Optional. “Auto” chooses drills for the session focus. Select “Starts / Race” only when you want race work.</span></div>
          <div className="chip-row" role="group" aria-label="Technical emphasis">
            {EMPHASES.map((item) => <button className={emphasis === item ? "active" : ""} key={item} onClick={() => updateEmphasis(item)} type="button">{emphasisLabel(item)}</button>)}
          </div>
        </div>

        <div className="coaching-intelligence-grid">
          <section className="diagnostic-panel">
            <div><p className="eyebrow">What are you seeing?</p><h3>Diagnostic drill selector</h3><p>Choose the largest boat-wide limiter. The tool recommends one drill and one cue.</p></div>
            <label><span>Observed issue</span><select onChange={(event) => setDiagnosticKey(event.target.value)} value={diagnosticKey}><option value="">Choose an observed issue…</option>{DIAGNOSTICS.map((item) => <option key={item.issue}>{item.issue}</option>)}</select></label>
            {selectedDiagnostic && <div className="diagnostic-result"><span>Recommended drill · {selectedDiagnostic.drill.status === "limited" ? "limited-use" : "active"}</span><strong>{selectedDiagnostic.drill.name}</strong><p>{selectedDiagnostic.why}</p><b>Primary cue: {selectedDiagnostic.drill.cues[0]}</b>{selectedDiagnosticHistory.length > 0 && <small>Previous use: {selectedDiagnosticHistory.length} review{selectedDiagnosticHistory.length === 1 ? "" : "s"}; average effectiveness {(selectedDiagnosticHistory.reduce((sum, review) => sum + Number(review.drillEffectiveness), 0) / selectedDiagnosticHistory.length).toFixed(1)}/5.</small>}<button onClick={applyDiagnostic} type="button">Use this drill in the plan</button></div>}
          </section>
          <section className="next-practice-panel">
            <p className="eyebrow">Recent history</p><h3>Next-practice guidance</h3><p>{nextPractice}</p><small>Progression only advances after two completed sessions without an unresolved issue.</small>
          </section>
        </div>

        <div className="plan-layout">
          <div className="detailed-blocks">
            {session.map((block, index) => (
              <article className="detail-card" key={`${block.id}-${block.detail}`}>
                <div className="detail-number">{String(index + 1).padStart(2, "0")}</div>
                <div className="detail-content">
                  <div className="detail-title"><div><span>{block.minutes} minutes</span><h3>{block.name}</h3><p>{block.detail}</p></div>{block.id.startsWith("drill-") && <button onClick={() => { clearLoadedPractice(); setVariation((value) => value + 1); }} type="button">↻ New drill mix</button>}</div>
                  <div className="detail-grid">
                    <div><h4>Purpose</h4><p>{block.objective}</p></div>
                    <div><h4>Set</h4><p>{block.set}</p></div>
                  </div>
                  <div className="cue-list"><strong>Primary coach cue</strong>{block.cues.slice(0, 1).map((cue) => <span key={cue}>{cue}</span>)}</div>
                </div>
              </article>
            ))}
          </div>

          <aside className="coach-notes">
            <div className="notes-card">
              <p className="eyebrow">On-water notes</p>
              <h3>Coach&apos;s reminders</h3>
              <textarea aria-label="Coach notes" onChange={(event) => setNotes(event.target.value)} placeholder="Crew attendance, seat changes, conditions, corrections to revisit…" value={notes} />
              <small>Notes are included when you copy, print, or save the practice.</small>
            </div>
            <div className="logic-card">
              <span>Session logic</span>
              <p>The drills teach or reset the selected quality. The main set then asks the crew to sustain that same quality under an appropriate load.</p>
            </div>
          </aside>
        </div>
      </section>

      <section className="practice-review" aria-labelledby="practice-review-title">
        <div className="review-heading"><div><p className="eyebrow">Close the loop</p><h2 id="practice-review-title">60-second post-practice review</h2><p>Record what happened so the next practice reflects evidence, not memory.</p></div><span>{reviews.length} saved</span></div>
        {editingReview && <p className="review-editing">Editing the review of <b>{editingReview.sessionTitle}</b>, {editingReview.sessionDate}. The practice you are planning does not change.</p>}
        <div className="review-grid">
          <label><span>Outcome</span><select onChange={(event) => setReviewStatus(event.target.value as ReviewStatus)} value={reviewStatus}><option value="completed">Completed as planned</option><option value="modified">Modified</option><option value="skipped">Skipped</option></select></label>
          <label><span>Actual RPE</span><input min="1" max="10" onChange={(event) => setActualRpe(Number(event.target.value))} type="number" value={actualRpe} /></label>
          <label><span>Actual rate (spm)</span><input inputMode="decimal" max="150" min="20" onChange={(event) => setActualRate(event.target.value)} placeholder="If measured" type="number" value={actualRate} /></label>
          <label><span>Conditions / changes</span><input onChange={(event) => setReviewConditions(event.target.value)} placeholder="Wind, attendance, shortened set…" value={reviewConditions} /></label>
          <label><span>Issue to revisit</span><input onChange={(event) => setRevisit(event.target.value)} placeholder="Leave blank if the quality held" value={revisit} /></label>
          <label><span>Drill reviewed</span><select onChange={(event) => setDrillUsed(event.target.value)} value={drillUsed}><option value="">None selected</option>{drillUsed && !session.some((block) => block.id.startsWith("drill-") && block.detail === drillUsed) && <option value={drillUsed}>{drillUsed}</option>}{session.filter((block) => block.id.startsWith("drill-")).map((block) => <option key={block.id} value={block.detail}>{block.detail}</option>)}</select></label>
          <label><span>Drill effectiveness</span><select disabled={!drillUsed} onChange={(event) => setDrillEffectiveness(event.target.value ? Number(event.target.value) : null)} value={drillEffectiveness ?? ""}><option value="">Not rated</option><option value="1">1 — Did not help</option><option value="2">2 — Limited change</option><option value="3">3 — Useful</option><option value="4">4 — Clear improvement</option><option value="5">5 — Strong correction</option></select></label>
        </div>
        <button className="review-save" onClick={saveReview} type="button">{editingReviewId ? "Update practice review" : "Save practice review"}</button>
        {editingReviewId && <button className="review-cancel" onClick={resetReviewForm} type="button">Cancel editing</button>}
        {reviews.length > 0 && <div className="review-history"><h3>Recent reviews</h3>{[...reviews].sort((a, b) => b.savedAt.localeCompare(a.savedAt)).slice(0, 6).map((review) => <article key={review.id}><div><strong>{review.sessionTitle}</strong><span>{review.sessionDate} · {review.focus} · {review.status} · RPE {review.actualRpe}{review.actualRate ? ` · ${review.actualRate} spm${review.targetRate ? ` (planned ${review.targetRate})` : ""}` : ""}</span>{review.revisit && <small>Revisit: {review.revisit}</small>}</div><div><button onClick={() => editReview(review)} type="button">Edit</button><button onClick={() => deleteReview(review.id)} type="button">Delete</button></div></article>)}</div>}
      </section>

      <TimeTrialsPanel showNotice={showNotice} />

      {libraryOpen && (
        <div className="drawer-backdrop" onMouseDown={() => setLibraryOpen(false)}>
          <aside aria-modal="true" className="library-drawer" aria-label="Saved practices" onMouseDown={(event) => event.stopPropagation()} role="dialog">
            <div className="drawer-heading"><div><p className="eyebrow">This device</p><h2>Saved practices</h2></div><button aria-label="Close saved practices" autoFocus onClick={() => setLibraryOpen(false)} type="button">×</button></div>
            {savedPlans.length === 0 ? <div className="empty-state"><span>▱</span><h3>No saved practices yet</h3><p>Save a session and it will appear here for quick reuse.</p></div> : (
              <div className="saved-list saved-list-manage">{savedPlans.map((plan) => <article key={plan.id}><button onClick={() => loadPlan(plan)} type="button"><span><strong>{plan.title || `${normalizeFocus(plan.focus)} · ${plan.duration} min`}</strong><small>{plan.crew} crew · {plan.duration} min · {plan.savedAt}</small></span><b>Load →</b></button><div><button onClick={() => renamePlan(plan)} type="button">Rename</button><button onClick={() => duplicatePlan(plan)} type="button">Duplicate</button><button onClick={() => deletePlan(plan.id)} type="button">Delete</button></div></article>)}</div>
            )}
          </aside>
        </div>
      )}


      {printOpen && (
        <div className="print-dialog-backdrop" onMouseDown={() => setPrintOpen(false)}>
          <section className="print-dialog" aria-modal="true" aria-labelledby="training-print-title" role="dialog" onMouseDown={(event) => event.stopPropagation()}>
            <div className="print-dialog-heading"><div><p className="eyebrow">Print training plan</p><h2 id="training-print-title">Choose your coaching format</h2></div><button aria-label="Close print options" onClick={() => setPrintOpen(false)} type="button">×</button></div>
            <div className="print-meta-fields">
              <label><span>Plan title</span><input autoFocus onChange={(event) => setPrintTitle(event.target.value)} value={printTitle} /></label>
              <label><span>Practice date</span><input onChange={(event) => setPrintDate(event.target.value)} type="date" value={printDate} /></label>
            </div>
            <div className="print-choice-grid">
              <article className="print-choice-card"><span className="print-choice-icon">▤</span><strong>Dockside run sheet</strong><small>One portrait page with the timeline, executable sets, key cues, and note space.</small><div className="print-format-actions"><button disabled={Boolean(exportingPrint)} onClick={() => printTrainingPlan("run-sheet")} type="button">Print</button><button disabled={Boolean(exportingPrint)} onClick={() => exportTrainingPlan("run-sheet", "pdf")} type="button">Save PDF</button><button disabled={Boolean(exportingPrint)} onClick={() => exportTrainingPlan("run-sheet", "png")} type="button">Save PNG</button></div></article>
              <article className="print-choice-card"><span className="print-choice-icon">▥</span><strong>Detailed coaching plan</strong><small>Full purpose, set instructions, coaching cues, and notes across as many pages as needed.</small><div className="print-format-actions"><button disabled={Boolean(exportingPrint)} onClick={() => printTrainingPlan("detailed")} type="button">Print</button><button disabled={Boolean(exportingPrint)} onClick={() => exportTrainingPlan("detailed", "pdf")} type="button">Save PDF</button><button disabled={Boolean(exportingPrint)} onClick={() => exportTrainingPlan("detailed", "png")} type="button">Save PNG</button></div></article>
            </div>
            <p className="print-dialog-note">Print or save directly. PDF creates one shareable document, PNG saves one image per page. Both use US Letter paper and remain readable in black and white.</p>
          </section>
        </div>
      )}

      {printVariant && (
        <section className={`print-document training-print-document training-print-${printVariant}`}>
          {printVariant === "run-sheet" ? (
            <article className="training-print-page training-run-sheet">
              <header className="print-brand-header">
                <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/kdbc-logo.jpeg`} alt="Kingston Dragon Boat Club" />
                <div><span>Training Plan</span><strong>Coach Tools</strong></div>
              </header>
              <div className="print-title-row"><div><p>{crew} crew · {duration} minutes</p><h1>{printTitle || `${focus} Practice`}</h1></div><div><span>Practice date</span><strong>{printDate || "Not set"}</strong></div></div>
              <div className="print-session-strip"><span><b>Focus</b>{focus}</span><span><b>Emphasis</b>{emphasisLabel(emphasis)}</span><span><b>Festival</b>{festivalWeeks === 0 ? "Race day" : `${festivalWeeks} weeks`}</span><span><b>Total</b>{total} min</span></div>
              <div className="run-sheet-table">
                <div className="run-sheet-head"><span>Time</span><span>Block & execution</span><span>Coach cues</span></div>
                {session.map((block, index) => <div className="run-sheet-row" key={block.id}><span><b>{String(index + 1).padStart(2, "0")}</b><strong>{block.minutes} min</strong></span><span><b>{block.name}</b><small>{block.set}</small></span><span>{block.cues.slice(0, 1).map((cue) => <i key={cue}>{cue}</i>)}</span></div>)}
              </div>
              <div className="print-coach-rule"><b>Coach&apos;s rule</b><span>{focusCopy[focus].cue}. Reset the set when the selected quality is lost.</span></div>
              <div className="print-notes-box"><b>On-water notes</b><p>{notes || ""}</p><span /><span /><span /></div>
              <footer className="print-page-footer"><span>KDBC Coach Tools</span><span>{printTitle || `${focus} Practice`}</span></footer>
            </article>
          ) : (
            detailedPrintPages.map((blocks, pageIndex) => (
              <article className="training-print-page training-detailed-plan" key={`detailed-page-${pageIndex}`}>
                <header className="print-brand-header">
                  <img src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/kdbc-logo.jpeg`} alt="Kingston Dragon Boat Club" />
                  <div><span>Detailed Training Plan</span><strong>Page {pageIndex + 1} of {detailedPrintPages.length}</strong></div>
                </header>
                <div className="print-title-row"><div><p>{crew} crew · {duration} minutes</p><h1>{printTitle || `${focus} Practice`}</h1></div><div><span>Practice date</span><strong>{printDate || "Not set"}</strong></div></div>
                <div className="print-session-strip"><span><b>Focus</b>{focus}</span><span><b>Emphasis</b>{emphasisLabel(emphasis)}</span><span><b>Festival</b>{festivalWeeks === 0 ? "Race day" : `${festivalWeeks} weeks`}</span><span><b>Total</b>{total} min</span></div>
                <section className="detailed-print-blocks">
                  {blocks.map((block, blockIndex) => <article className="detailed-print-card" key={block.id}><div className="detailed-print-number">{String(pageIndex * 3 + blockIndex + 1).padStart(2, "0")}</div><div><header><span>{block.minutes} minutes</span><h2>{block.name}</h2><p>{block.detail}</p></header><div className="detailed-print-grid"><section><b>Purpose</b><p>{block.objective}</p></section><section><b>Set</b><p>{block.set}</p></section></div><div className="detailed-print-cues"><b>Primary coach cue</b>{block.cues.slice(0, 1).map((cue) => <span key={cue}>{cue}</span>)}</div></div></article>)}
                </section>
                {pageIndex === detailedPrintPages.length - 1 && <div className="print-notes-box detailed-notes"><b>Coach&apos;s notes</b><p>{notes || ""}</p><span /><span /><span /></div>}
                <footer className="print-page-footer"><span>KDBC Coach Tools</span><span>{printTitle || `${focus} Practice`} · {pageIndex + 1}/{detailedPrintPages.length}</span></footer>
              </article>
            ))
          )}
        </section>
      )}

      </>}

      {exportingPrint && <div className="toast export-toast" role="status">Preparing {exportingPrint.toUpperCase()}…</div>}
      {!exportingPrint && notice && <div className="toast" role="status">✓ {notice}</div>}
    </main>
  );
}
