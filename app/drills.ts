import "./shared-drills.js";

type DrillCard = {
  name: string;
  category: string;
  useFor: string;
  how: string;
  cues: string[];
  aliases?: string[];
  limitedUse?: boolean;
};

/** The list Training Builder and Stroke Review share. See shared-drills.js. */
export const sharedDrills = (globalThis as unknown as {
  KDBC_DRILL_LIST: { version: number; drills: DrillCard[]; canonicalName(name: string): string; find(name: string): DrillCard | null };
}).KDBC_DRILL_LIST;

export type Focus = "Stability" | "Technique" | "Endurance" | "Power" | "Speed";

export type Drill = {
  name: string;
  set: string;
  objective: string;
  cues: string[];
  status?: "limited";
};

type Diagnostic = {
  issue: string;
  drill: Drill;
  why: string;
};

/** Name and cues come from the drill card; the set and purpose are written for the practice focus. */
function fromCard({ name, set, objective }: { name: string; set: string; objective: string }): Drill {
  const card = sharedDrills.find(name);
  if (!card || card.name !== name) throw new Error(`"${name}" is not in shared-drills.js`);
  return { name, set, objective, cues: card.cues, ...(card.limitedUse ? { status: "limited" as const } : {}) };
}

export const drillPools: Record<Focus | "Catch" | "Exit & Recovery" | "Starts", Drill[]> = {
  Stability: [
    fromCard({
      name: "Tall Paddling for Breathing",
      set: "Crunch into a tight ball and take 5 deep breaths. Sit tall and take 5 deep breaths. Compare the difference, then paddle 2 minutes while maintaining the taller posture.",
      objective: "Show how posture supports breathing, stability, and sustainable movement.",
    }),
    fromCard({
      name: "Sectional Paddling",
      set: "Build boat speed and let it run. Paddle by seat pairs or sections: front 4, middle 4, back 6; then front half and back half. Rejoin the whole crew without changing the hull balance.",
      objective: "Develop section awareness while keeping the boat stable as paddlers enter and leave the stroke cycle.",
    }),
    fromCard({
      name: "Paddling Blind",
      set: "Take 10 strokes to establish boat speed. On the call, paddlers close their eyes and feel the hull and crew rhythm. Begin slower than normal; repeat only as control improves.",
      objective: "Improve balance and boat feel by reducing reliance on visual timing.",
    }),
    fromCard({
      name: "Hang Time - Float it Back",
      set: "Use a 2:1 or 3:1 rhythm: normal drive through the water, then float the paddle back to the front. Compare 20 rushed recoveries with 20 strokes that allow the boat to glide.",
      objective: "Create stability and glide by removing unnecessary movement during recovery.",
    }),
  ],
  Technique: [
    fromCard({
      name: "Push and Pull",
      set: "Start with the blade fully buried at the front. Pull through with best technique. At the exit, keep the blade in the water and move it back to the front. Repeat slowly, then transfer the same loaded feeling into normal strokes.",
      objective: "Help paddlers feel continuous blade load and recognize when pressure slips.",
    }),
    fromCard({
      name: "Find Your Entry Point",
      set: "Place the blade fully buried at the exit and move it through the water toward the catch. Mark the natural reach point on the gunnel, then use that point during normal recovery.",
      objective: "Find effective reach and entry without collapsing or overreaching.",
    }),
    fromCard({
      name: "Upside Down Paddle",
      set: "Turn paddles upside down and move through the stroke slowly. Search for resistance instead of pushing through. Turn paddles back and reproduce the same heavy-water feeling with a fully buried blade.",
      objective: "Heighten awareness of heavy water, blade loading, and pressure transfer.",
    }),
    fromCard({
      name: "Use Your Body",
      set: "Take 10 strokes hands only; 10 hands and arms; 10 adding shoulders; 10 adding core rotation; 10 adding hip rotation; and 10 adding heel pressure and hip cycling. Briefly explain each layer.",
      objective: "Build the stroke progressively so paddlers feel whole-body connection rather than arm effort.",
    }),
    fromCard({
      name: "80/100 Rotation",
      set: "Paddle 10 strokes at about 80% of normal reach, then 10 strokes at 100% controlled rotation and reach. Keep the spine long, hinge from the hips, and avoid collapsing or over-rotating. Repeat while comparing connection and boat movement.",
      objective: "Build reach through controlled rotation and a hip hinge rather than arm extension or a collapsed spine.",
    }),
  ],
  Endurance: [
    fromCard({
      name: "Pause Before the Catch",
      set: "Hold paddles just above the water at full setup. On command, take 1 clean stroke and reset together. Build to short continuous sequences, then carry the same patience into sustained paddling.",
      objective: "Protect front-end patience and shared timing before adding duration.",
    }),
    fromCard({
      name: "Part Paddling",
      set: "Build boat speed and let it run. Two paddlers at a time take 10 strokes with their seat partner, moving from seat 1 through seat 10 and back. Repeat with groups of 4, halves, or odds and evens.",
      objective: "Make section timing visible and teach paddlers to match the boat before adding effort.",
    }),
    fromCard({
      name: "Pause Strokes",
      set: "Hold paddles just above the water. On command, take 1 stroke and reset to the starting position. Repeat, then build to 2, 3, and up to 10 continuous strokes. Rest shoulders between sets.",
      objective: "Develop patience at the front and a shared start to every stroke sequence.",
    }),
    fromCard({
      name: "Stroke Rate",
      set: "Paddle slowly for 10 strokes. On the call “3-2-1-Up,” increase rate together for 10 strokes. Return to the slower rhythm and repeat several times without losing length.",
      objective: "Teach the crew to change rate as one unit instead of accelerating individually.",
    }),
    fromCard({
      name: "7-Up",
      set: "Whole boat takes 1 stroke, returns to the front and lets the boat glide. Then 2 continuous strokes and reset at the front. Build to 3, 4, 5, 6, then 7, keeping the first stroke clean before adding more.",
      objective: "Build shared timing and a clean reset at the front before adding continuous strokes.",
    }),
  ],
  Power: [
    fromCard({
      name: "Use Your Body",
      set: "Take 10 strokes hands only; 10 hands and arms; 10 adding shoulders; 10 adding core rotation; 10 adding hip rotation; and 10 adding heel pressure and hip cycling. Explain the change in force between layers.",
      objective: "Show how progressively adding the body increases force without simply pulling harder with the arms.",
    }),
    fromCard({
      name: "Legs Cycling",
      set: "Try paddle-side foot forward, non-paddle-side foot forward, both legs behind, then both legs forward. Paddle briefly in each position and ask how the force transfer changes. Finish in the strongest stable position.",
      objective: "Help paddlers feel how leg position and hip cycling contribute to force production.",
    }),
    fromCard({
      name: "Push and Pull",
      set: "Start with the blade fully buried at the front. Pull through with best technique. Keep the blade in the water at the exit and move it back to the front. Repeat, then apply the same load to 10 strong normal strokes.",
      objective: "Develop force against loaded water while preventing blade slip.",
    }),
    fromCard({
      name: "Upside Down Paddle",
      set: "Turn paddles upside down and move through the stroke. Find resistance instead of rushing through it. Turn paddles back and take 20 strokes with full blades and the same heavy-water feeling.",
      objective: "Reinforce that effective power begins with connection to heavy water.",
    }),
    fromCard({
      name: "Frankenstein",
      set: "At a low rate, paddlers keep their elbows straight so the paddle moves only through core rotation and cycling legs and hips. Use a short block, then return to normal paddling and keep the same body-led feel.",
      objective: "Create reach and power through rotation and the lower body rather than arm movement.",
    }),
  ],
  Speed: [
    fromCard({
      name: "Stroke Rate",
      set: "Paddle slowly for 10 strokes. On “3-2-1-Up,” increase rate together for 10 strokes. Repeat, adding rate only while the crew preserves length, blade depth, and timing.",
      objective: "Increase stroke rate as one crew without shortening or rushing the front end.",
    }),
    fromCard({
      name: "Hang Time - Float it Back",
      set: "Use a 2:1 rhythm between the drive and recovery. Feel the boat glide, then gradually reduce the air time while preserving the same clean run and relaxed recovery.",
      objective: "Teach paddlers to gain rate through efficient recovery rather than rushing the water phase.",
    }),
    fromCard({
      name: "Your Paddle Talks to You",
      set: "Paddle at a controlled rate and listen for splash at entry and exit. Increase the rate in short steps, stopping whenever the sound becomes noisy. Reset and repeat cleanly.",
      objective: "Use sound as immediate feedback for catch and exit quality as speed rises.",
    }),
    fromCard({
      name: "Middle Acceleration",
      set: "Take 4–15 fast, powerful strokes at one-half to three-quarter length. Adjust the number to the crew’s strength and timing. Recover fully and repeat only when the boat is settled.",
      objective: "Develop fast acceleration without trading away blade load or crew synchronization.",
    }),
  ],
  Catch: [
    fromCard({
      name: "Catch and Pull",
      set: "Set up at the front. Catch and count one out loud before sitting up and pulling. Perform stopped or very slowly, then remove the count while keeping the same sequence.",
      objective: "Separate blade entry from pressure to correct splashing and early pulling.",
    }),
    fromCard({
      name: "Find Your Entry Point",
      set: "Place the blade fully buried at the exit and move it through the water toward the catch. Mark the natural reach point on the gunnel. Use that point as the target during normal air recovery.",
      objective: "Find an effective entry point without collapsing or overreaching.",
    }),
    fromCard({
      name: "1/4, 1/2, 3/4, Whole Paddle",
      set: "Paddle first with only the blade corner in the water, then one-half, three-quarters, and finally the whole blade. Hold each depth long enough to clearly feel the difference.",
      objective: "Build awareness of blade depth and show why full burial is required for effective pressure.",
    }),
    fromCard({
      name: "Pause Strokes",
      set: "Hold paddles just above the water. Take 1 stroke on command and reset. Build gradually to 10 continuous strokes, preserving the same set position and simultaneous catch.",
      objective: "Develop front-end patience, preparation, and a synchronized entry.",
    }),
  ],
  "Exit & Recovery": [
    fromCard({
      name: "Catch and Pull - Shoveling at Exit",
      set: "Paddle with a consistent downward press through the drive. At the exit, lift the chest as the blade presses down and out. Transfer the clean exit into 20 normal strokes.",
      objective: "Correct shovelling and a negative blade angle at the exit.",
    }),
    fromCard({
      name: "Hang Time - Float it Back",
      set: "Use a 2:1 or 3:1 rhythm: normal water phase, then float the paddle to the front. Compare rushed recovery with deliberate glide and keep the cleaner boat run.",
      objective: "Remove recovery rush and allow the boat to glide before the next catch.",
    }),
    fromCard({
      name: "Your Paddle Talks to You",
      set: "Listen to the sound of each entry and exit. Paddle at a steady rate and reduce splash at both ends of the stroke before adding speed.",
      objective: "Use sound to identify a clean exit and efficient blade path.",
    }),
    fromCard({
      name: "Do Not Spill the Champagne",
      set: "Imagine holding a fine glass in the bottom hand. Move through the stroke while keeping the bottom hand and arm parallel to the water. Repeat in short controlled sets.",
      objective: "Correct the bottom-arm path and maintain extension through exit and recovery.",
    }),
  ],
  Starts: [
    fromCard({
      name: "Starts - First Strokes",
      set: "Take 3–5 slow, fully buried strokes from a dead stop at one-half to three-quarter length. Lean forward and slightly outside; the first movement is down into the water.",
      objective: "Move the boat cleanly from a dead stop before acceleration begins.",
    }),
    fromCard({
      name: "Middle Acceleration",
      set: "Take 4–15 fast, powerful strokes at one-half to three-quarter length. Choose the count based on crew strength and timing, then recover fully before repeating.",
      objective: "Accelerate the hull after the first strokes without losing connection.",
    }),
    fromCard({
      name: "Transition",
      set: "Once top speed is reached, shift into the full race stroke over 3–5 strokes rather than changing in one stroke. Repeat the transition separately before joining the full sequence.",
      objective: "Move smoothly from acceleration to race rhythm without disrupting timing.",
    }),
  ],
};

export const DIAGNOSTICS: Diagnostic[] = [
  { issue: "The boat feels unstable or paddlers are bracing", drill: drillPools.Stability[1], why: "Sectional work isolates where hull movement begins without asking the crew to add power." },
  { issue: "The catch is splashy, shallow, or rushed", drill: drillPools.Catch[0], why: "Catch and Pull separates blade entry from pressure so the crew can feel a fully buried blade." },
  { issue: "Paddlers are reaching with arms instead of rotating", drill: fromCard({ name: "Rotation - Using Only Arms", set: "Model the setup without paddles. Hold the paddle at mid-shaft and rotate from the hips while keeping a long spine. Add a small hinge toward the water, then return to normal strokes.", objective: "Replace arm reach with controlled hip rotation and a stable body shape." }), why: "The reduced movement gives paddlers a clear body-first sensation before the full stroke returns." },
  { issue: "The blade enters at an angle or spears forward", drill: fromCard({ name: "Angled Entry Correction", set: "Compare both hands at setup. Reach equally through top and bottom arms so the paddle enters nearly vertical, then take short controlled sets.", objective: "Correct negative entry angle and improve blade placement." }), why: "Equal hand reach gives the paddle a cleaner, more vertical path into the water." },
  { issue: "The blade faces the wrong way through the water", drill: fromCard({ name: "Rotated Blade", set: "Stop and review the grip. Knuckles and thumbs of both hands face straight ahead toward the front of the boat. Take short controlled sets and check the grip again.", objective: "Correct the grip so the blade face stays square through the stroke." }), why: "A turned blade usually starts with the grip, so check the hands before changing the stroke." },
  { issue: "The crew is out of time", drill: drillPools.Endurance[1], why: "Part Paddling makes timing differences visible in small sections before rebuilding the whole boat." },
  { issue: "Recovery is rushed and the boat will not glide", drill: drillPools["Exit & Recovery"][1], why: "Hang Time removes unnecessary recovery speed and lets paddlers feel when the hull runs freely." },
  { issue: "The paddle swings away from the boat", drill: fromCard({ name: "Paddle Swings Away", set: "Keep the top hand up and in front of the face. Keep the bottom-hand thumb close to the side of the boat through short controlled strokes.", objective: "Keep the paddle path compact and aligned with the hull." }), why: "A compact hand path reduces lateral movement and makes the recovery easier to time." },
  { issue: "Power is coming mostly from the arms", drill: drillPools.Power[0], why: "The progressive body sequence lets paddlers compare arm effort with whole-body force transfer." },
  { issue: "Exits are late or shovelling water", drill: drillPools["Exit & Recovery"][0], why: "The downward-and-outward exit removes the negative blade angle before it disrupts recovery timing." },
  { issue: "Paddlers lunge and drop body weight toward the water", drill: fromCard({ name: "Rotation - Lunging", set: "Watch for arm reach followed by the body falling toward the water without hip or waist rotation. Rebuild the reach from the hips with the outside arm parallel to the water and gunnel, using short controlled sets.", objective: "Replace a falling reach with controlled rotation and core support." }), why: "Naming the fall separates real rotation from body weight dropping, so the paddler can feel the difference." },
  { issue: "Paddlers over-rotate, with the top arm bent or behind the head", drill: fromCard({ name: "Over Rotation", set: "Check core position and rotation at the hips. Keep the arms from following too far behind the body so the paddle does not hit the boat before entry. Take short sets at a controlled rate.", objective: "Find a controlled amount of rotation that still sets up a clean entry." }), why: "Limiting rotation to what the hips can control keeps the entry clean and the top arm in front." },
  { issue: "Paddlers cannot feel where their rotation should stop", drill: fromCard({ name: "Hand on Your Back", set: "Even-numbered paddlers hold a hand behind the paddler ahead at the upright point. Paddlers take strokes without their back touching the hand behind them, then swap.", objective: "Give paddlers a physical marker for the end of rotation." }), why: "Touch feedback shows over-rotation more clearly than verbal cues alone." },
  { issue: "The top hand drifts away from the body", drill: fromCard({ name: "Hand on Forehead", set: "The paddler puts the top hand on the forehead and keeps it there through the stroke. This exaggerates an over-bent top arm so the paddler feels what not to do, then returns to a normal grip.", objective: "Make a poor top-arm shape obvious so the paddler can correct it." }), why: "Exaggerating the fault briefly makes the correct top-arm position easier to find." },
];
