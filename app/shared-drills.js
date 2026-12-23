/*
 * KDBC shared drill list, used by both Training Builder and Stroke Review.
 *
 * Names, wording and cues follow the KDBC coach drill cards. This file exists in both
 * repositories and the two copies must be identical:
 *   dragon-boat-training-builder/app/shared-drills.js
 *   dragonboat-stroke-coach/shared-drills.js
 *
 * To change a drill: edit it here, raise "version" by one, and copy the file to the other
 * repository. When renaming a drill, keep the old name in "aliases" so saved reviews and
 * shortlists still find it. A test in each repository checks the two copies.
 */
globalThis.KDBC_DRILL_LIST = {
  version: 1,
  drills: [
    {
      name: "Push and Pull",
      category: "Connection & Timing",
      useFor: "Connection / load",
      how: "Start fully buried at the front. Pull through with best technique. At exit, keep the blade in the water and move it back to the front. Repeat several times.",
      cues: ["Feel the water", "Do not lose the load"],
    },
    {
      name: "7-Up",
      category: "Connection & Timing",
      useFor: "Timing / synchronization",
      how: "Whole boat takes 1 stroke, returns to the front, and lets the boat glide. Then 2 continuous strokes, reset at the front. Build 3, 4, 5, 6, then 7.",
      cues: ["Together first", "Match the front"],
    },
    {
      name: "Sectional Paddling",
      category: "Connection & Timing",
      useFor: "Section awareness / timing",
      how: "Build boat speed. Let it run. Have pairs or sections paddle: seat pairs, first 4/next 4/back 6, front half/back half, odds/evens.",
      cues: ["Watch the front", "Stay in unison"],
    },
    {
      name: "Frankenstein",
      category: "Body Mechanics",
      useFor: "Core rotation / no arms",
      how: "Paddlers cannot bend elbows. The paddle moves only by core rotation and cycling legs and hips.",
      cues: ["No arms - rotate", "Show your back"],
    },
    {
      name: "80/100 Rotation",
      category: "Body Mechanics",
      useFor: "Rotation / controlled reach",
      how: "Paddle 10 strokes at about 80% of normal reach, then 10 strokes at 100% controlled rotation and reach. Keep the spine long, hinge from the hips, and avoid collapsing or over-rotating. Repeat while comparing connection and boat movement.",
      cues: ["Rotate, then reach", "Stay long"],
    },
    {
      name: "Catch and Pull",
      category: "Catch & Entry",
      useFor: "Splashing / early pull",
      how: "Set up at the front. Catch. Count one out loud before sitting up and pulling. Best done stopped or very slow.",
      cues: ["Bury first", "Catch then go"],
    },
    {
      name: "Pause Before the Catch",
      category: "Connection & Timing",
      useFor: "Timing / set-up patience",
      how: "Set the whole crew at full reach with blades just above the water. Hold for one count, then bury together and take one clean stroke. Reset and repeat. Progress to 3, then 5 continuous strokes only when the crew stays together.",
      cues: ["Set together", "Bury together"],
    },
    {
      name: "Pause Strokes",
      category: "Catch & Entry",
      useFor: "Timing / patience",
      how: "Paddles start just above the water. On command, take 1 stroke and reset to starting position. Repeat, then build to 2, 3, up to 10 strokes. Rest shoulders between sets.",
      cues: ["Hold the front", "Reset together"],
    },
    {
      name: "Find Your Entry Point",
      category: "Catch & Entry",
      useFor: "Optimal hang / entry",
      how: "Put blade fully buried at exit. Keep blade buried and move it through water toward the catch point. Mark the reach point on the gunnel. Use that as the air reach point.",
      cues: ["Drop to full blade", "Find your point"],
    },
    {
      name: "1/4, 1/2, 3/4, Whole Paddle",
      category: "Catch & Entry",
      useFor: "Blade depth awareness",
      how: "Paddle with only corner tip in water, then 1/2 blade, then 3/4 blade, then whole blade.",
      cues: ["Full blade = full power"],
      aliases: ["¼, ½, ¾, Whole Paddle"],
    },
    {
      name: "Angled Entry Correction",
      category: "Catch & Entry",
      useFor: "Spearing or negative angle",
      how: "If bottom hand reaches farther than top, straighten top arm. If top hand is too far from body, extend bottom hand so both hands reach equally and paddle enters almost vertical.",
      cues: ["Equal hands", "Vertical blade"],
    },
    {
      name: "Rotated Blade",
      category: "Catch & Entry",
      useFor: "Incorrect grip / blade facing wrong way",
      how: "Review grip. Knuckles and thumbs of both hands face straight ahead toward the front of the boat.",
      cues: ["Knuckles forward"],
    },
    {
      name: "Paddle Swings Away",
      category: "Catch & Entry",
      useFor: "Top hand drops or swings",
      how: "Keep top hand up, in front of the face, and over the side of the boat. Keep bottom-hand thumb close to the side of the boat.",
      cues: ["Top hand in front", "Thumb close"],
      aliases: ["Paddle Path Correction"],
    },
    {
      name: "Part Paddling",
      category: "Timing & Boat Feel",
      useFor: "Timing / awareness",
      how: "Build boat speed and let it run. Two paddlers at a time take 10 strokes with their seat partner only, starting seat 1 through seat 10 and back. Repeat with 4s, halves, odds/evens.",
      cues: ["See the boat", "Stay together"],
    },
    {
      name: "Stroke Rate",
      category: "Timing & Boat Feel",
      useFor: "Rate control",
      how: "Paddle slow for 10 strokes. Count “3-2-1-Up!” and increase rate for 10 strokes. Repeat several times.",
      cues: ["Rate up together"],
    },
    {
      name: "Paddling Blind",
      category: "Timing & Boat Feel",
      useFor: "Feel the boat",
      how: "All paddle 10 strokes to get moving. On the call, paddlers close eyes and feel the boat. Start slower than normal, then increase as control improves.",
      cues: ["Feel the boat", "Trust the rhythm"],
      limitedUse: true,
    },
    {
      name: "Hang Time - Float it Back",
      category: "Timing & Boat Feel",
      useFor: "Glide / no rushing",
      how: "Use 2:1 or 3:1 ratio: regular stroke in water, then float paddle back toward the front. Compare 20 strokes with minimal air time vs more air time.",
      cues: ["Let it run", "Feel the glide"],
      aliases: ["Hang Time — Float It Back", "Hang Time / Float it Back"],
    },
    {
      name: "Your Paddle Talks to You",
      category: "Timing & Boat Feel",
      useFor: "Sensory feedback",
      how: "Listen to paddle sounds. A solid catch is quiet with limited splash. A solid exit is also quiet with limited splash.",
      cues: ["Quiet is clean"],
    },
    {
      name: "Rotation - Using Only Arms",
      category: "Rotation",
      useFor: "Arm reach only",
      how: "Model rotation on land and seated in boat without paddle. Have paddler hold paddle mid-shaft and gently pull forward to feel hip rotation. Then add bending toward water at waist.",
      cues: ["Turn from hips", "Show your back"],
      aliases: ["Rotation — Using the Body"],
    },
    {
      name: "Rotation - Lunging",
      category: "Rotation",
      useFor: "Body falls to water",
      how: "Identify arm reach followed by body weight dropping without hip/waist rotation. Focus on core strength and outside arm parallel to water/gunnel.",
      cues: ["Rotate, do not fall"],
      aliases: ["Rotation — Lunging"],
    },
    {
      name: "Over Rotation",
      category: "Rotation",
      useFor: "Top arm bent / behind head",
      how: "Check core body position and rotation at hips. Arms should not follow too far behind the body; paddle should not hit boat before entry.",
      cues: ["Control rotation"],
    },
    {
      name: "Hand on Your Back",
      category: "Rotation",
      useFor: "Feel over-rotation",
      how: "Even-numbered paddlers hold hand behind paddler ahead at 90° upright point. Paddlers stroke; backs should not touch the hand behind them.",
      cues: ["Stop before you hit"],
    },
    {
      name: "Hand on Forehead",
      category: "Rotation",
      useFor: "Top hand away from body",
      how: "Paddler puts top hand on forehead and keeps it there throughout the stroke. This exaggerates an over-bent top arm so the paddler can feel what not to do.",
      cues: ["Notice the bad shape"],
    },
    {
      name: "Do Not Spill the Champagne",
      category: "Rotation",
      useFor: "Bottom arm path / extension",
      how: "Imagine holding a fine glass in bottom hand. Move through the stroke keeping hand and bottom arm parallel to the water.",
      cues: ["Do not spill"],
    },
    {
      name: "Use Your Body",
      category: "Power & Body Awareness",
      useFor: "Whole-body sequencing",
      how: "10 strokes hands only. 10 hands + arms. 10 add shoulders. 10 add core rotation. 10 add hip rotation. 10 add hip cycling by pushing off heels. Explain between sets.",
      cues: ["Build the body", "Legs and hips"],
    },
    {
      name: "Legs Cycling",
      category: "Power & Body Awareness",
      useFor: "Leg / hip power",
      how: "Try paddle-side foot forward, non-paddle-side foot forward, both legs behind, then both legs forward. After each position, ask how paddling changed.",
      cues: ["Push the floor"],
    },
    {
      name: "Tall Paddling for Breathing",
      category: "Power & Body Awareness",
      useFor: "Posture and breathing",
      how: "Crunch into tight ball and take 5 deep breaths. Sit tall and take 5 deep breaths. Ask how posture affected breathing.",
      cues: ["Sit tall to breathe"],
      aliases: ["Tall Paddling"],
    },
    {
      name: "Upside Down Paddle",
      category: "Power & Body Awareness",
      useFor: "Heavy water / technique feel",
      how: "Turn paddles upside down. Move through stroke with paddle upside down. Find the heavy water, do not just push through.",
      cues: ["Find heavy water"],
      limitedUse: true,
    },
    {
      name: "Catch and Pull - Shoveling at Exit",
      category: "Exit & Starts",
      useFor: "Negative angle / shoveling",
      how: "Focus on press down throughout the stroke. Paddlers lift chest up to sky as they press out the exit.",
      cues: ["Press down and out", "Chest up"],
      aliases: ["Catch and Pull — Exit Correction"],
    },
    {
      name: "Starts - First Strokes",
      category: "Exit & Starts",
      useFor: "Move from dead stop",
      how: "Usually 3-5 strokes. Slow, full-buried blade strokes at 1/2 to 3/4 length. Body leans forward and outside. Body is “itching” to go. First motion is down.",
      cues: ["First motion down"],
      aliases: ["Starts — First Strokes"],
    },
    {
      name: "Middle Acceleration",
      category: "Exit & Starts",
      useFor: "Acceleration strokes",
      how: "Usually 4-15 strokes. Fast and powerful. Full blade strokes with 1/2 to 3/4 length of full extension. Number varies by team strength, weight, and skill.",
      cues: ["Fast but powerful"],
    },
    {
      name: "Transition",
      category: "Exit & Starts",
      useFor: "Shift to race stroke",
      how: "Usually 3-5 strokes. Once top speed is reached, transition to full race stroke over 3-5 strokes, not in just 1. Caller may be drummer or steer.",
      cues: ["Build into race stroke"],
    },
  ],

  /** The current name for a drill, whether given its current or an older name. */
  canonicalName(name) {
    const match = this.drills.find((drill) => drill.name === name || drill.aliases?.includes(name));
    return match ? match.name : name;
  },

  find(name) {
    const current = this.canonicalName(name);
    return this.drills.find((drill) => drill.name === current) || null;
  },
};
