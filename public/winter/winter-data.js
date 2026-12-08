/* KDBC Winter Foundation 2027: session content.
   Follows "KDBC 2027 Season Plan (draft)": Foundation 1 Feb to 25 Apr, blocks A, B, C,
   2 strength + 2 aerobic sessions a week (about 3 hours), prehab every session,
   fitness tests in the weeks of 1 Feb, 8 Mar and 19 Apr.
   Exercise choice and doses are a coaching proposal for review, not club-tested material. */
window.KDBC_WINTER = {
  start: "2027-02-01",
  weeks: 12,
  testWeeks: [1, 6, 12],
  prehab: {
    title: "Prehab (every session, 10 min)",
    items: [
      "Band pull-apart, 2 × 15",
      "Band external rotation, elbow at your side, 2 × 12 each arm",
      "Scapular push-up, 2 × 10",
      "Open-book thoracic rotation, 2 × 6 each side",
      "Glute bridge, 2 × 12",
      "Dead bug, 2 × 8 each side",
      "Hip hinge with a broomstick on your back, 2 × 8"
    ]
  },
  test: {
    title: "Test day (with the club)",
    minutes: 45,
    rpe: "Best effort, good form",
    items: [
      "Prehab and a 10 min easy warm-up",
      "Timed plank: hold with a straight line from head to heels, stop when the hips sag",
      "Push-ups in 60 seconds: chest to a fist-height target, full lockout",
      "2-minute erg piece: record the distance",
      "Your coach records results in the club records sheet"
    ],
    note: "Do the same warm-up and the same order every test day so results can be compared."
  },
  blocks: [
    {
      id: "A", name: "Movement and base", weeks: [1, 2, 3, 4],
      aim: "Learn the hip hinge and rotation used in the stroke, build shoulder care habits and an aerobic base.",
      volume: { sets: [2, 3, 3, 2] },
      strength: [
        { title: "Strength 1", minutes: 35, items: [
          "Squat to a chair or box, 10",
          "Backpack Romanian deadlift (hip hinge), 10",
          "Incline push-up (hands on a counter or bench), 8 to 12",
          "Band or towel row, 12",
          "Side plank, 20 to 30 s each side",
          "Bird dog, 8 each side"
        ]},
        { title: "Strength 2", minutes: 35, items: [
          "Split squat, 8 each leg",
          "Single-leg glute bridge, 8 each leg",
          "Push-up (knees or incline as needed), 8 to 12",
          "Band pull-down or row, 12",
          "Front plank, 30 to 40 s",
          "Band anti-rotation press, 10 each side"
        ]}
      ],
      aerobic: [
        { title: "Aerobic 1: steady", minutes: [20, 25, 30, 20], rpe: "4 to 5",
          text: (m) => `${m} min continuous at a pace where you can still talk in full sentences.` },
        { title: "Aerobic 2: longer steady", minutes: [25, 30, 35, 25], rpe: "4 to 5",
          text: (m) => `${m} min continuous. Erg, bike, walk, run, swim or ski all count.` }
      ]
    },
    {
      id: "B", name: "Strength", weeks: [5, 6, 7, 8],
      aim: "Build leg drive, trunk and pulling strength while keeping shoulders healthy.",
      volume: { sets: [3, 3, 4, 2] },
      strength: [
        { title: "Strength 1", minutes: 40, items: [
          "Goblet squat, 8 to 10",
          "Romanian deadlift, 8 to 10",
          "Push-up or dumbbell bench press, 8 to 12",
          "One-arm row, 10 each arm",
          "Half-kneeling band chop (rotate from the hips), 10 each side",
          "Farmer carry, 30 m"
        ]},
        { title: "Strength 2", minutes: 40, items: [
          "Reverse lunge, 8 each leg",
          "Hip thrust, 10",
          "Half-kneeling single-arm press, pain-free range only, 8 each arm",
          "Inverted row (table or bar), 8 to 12",
          "Side plank with reach-through, 8 each side",
          "Suitcase carry, 30 m each hand"
        ]}
      ],
      aerobic: [
        { title: "Aerobic 1: intervals", minutes: [22, 26, 30, 22], rpe: "7 on, 3 easy",
          text: (m, w) => `5 min easy, then ${[6, 8, 10, 6][w]} × (1 min hard, 1 min easy), then 5 min easy. About ${m} min.` },
        { title: "Aerobic 2: steady", minutes: [30, 35, 40, 30], rpe: "4 to 5",
          text: (m) => `${m} min continuous at conversation pace.` }
      ]
    },
    {
      id: "C", name: "Paddling-specific", weeks: [9, 10, 11, 12],
      aim: "Turn strength into rotation under load and power endurance, and bridge into water week 1.",
      volume: { sets: [3, 4, 4, 2] },
      strength: [
        { title: "Strength 1: power-endurance circuit", minutes: 35, circuit: true, items: [
          "Rotational band pull or medicine-ball throw against a wall, each side",
          "Step-up (or jump squat if pain free)",
          "Push-up",
          "Band or seated row",
          "Seated band rotation in paddling position, each side",
          "Plank with shoulder taps"
        ], rule: "40 s work, 20 s rest per exercise. Rest 2 min between rounds." },
        { title: "Strength 2: maintain strength", minutes: 35, items: [
          "Goblet squat, 6 to 8 (heavier than block B)",
          "Romanian deadlift, 6 to 8",
          "Push-up, 10 to 15",
          "One-arm row, 8 to 10 each arm",
          "Half-kneeling band chop, 8 each side",
          "Dead bug, 8 each side"
        ]}
      ],
      aerobic: [
        { title: "Aerobic 1: erg or paddle-specific pieces", minutes: [30, 35, 40, 25], rpe: "6 to 7",
          text: (m, w) => `5 min easy, then ${[4, 5, 6, 3][w]} × (3 min strong, 2 min easy), then 5 min easy. On an erg, keep the rhythm smooth and record the distance of each piece.` },
        { title: "Aerobic 2: race rhythm", minutes: [25, 28, 32, 20], rpe: "8 on, easy off",
          text: (m, w) => `10 min easy, then ${["2 sets of 5", "2 sets of 6", "3 sets of 5", "1 set of 6"][w]} × (30 s hard, 30 s easy), 3 min easy between sets. Stay long and controlled.` }
      ]
    }
  ]
};
