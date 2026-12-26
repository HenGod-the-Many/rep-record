/**
 * The warm-up moves and stretches you can pick from (W-33). Written for this app:
 * one plain line each on how to do it. Doses follow common coaching practice:
 * before training, moving drills and nothing held longer than 30 s; afterwards,
 * 30 to 60 s a stretch. They are starting points, changed per routine.
 *
 * A routine keeps a copy of a move's name and dose, so changing this list never
 * changes a routine already made.
 */
export const AREAS = [
  'Whole body', 'Shoulders', 'Chest', 'Back', 'Wrists and arms', 'Spine', 'Core', 'Hips', 'Glutes', 'Quads', 'Hamstrings', 'Inner thighs', 'Calves and ankles', 'Breathing',
] as const;
export type Area = (typeof AREAS)[number];

/** A moving drill to get ready, or a stretch to hold. */
export type MoveUse = 'ready' | 'stretch';

export interface Move {
  id: string;
  name: string;
  area: Area;
  use: MoveUse;
  /** Reps or seconds, never both. For `eachSide` it is the dose of one side. */
  reps: number | null;
  seconds: number | null;
  eachSide: boolean;
  /** 1 anyone, 2 needs some practice, 3 advanced. */
  level: 1 | 2 | 3;
  /** What you need besides the floor. */
  gear: string;
  how: string;
}

/** "30s" or "10", with " each" for one side at a time. */
type Dose = `${number}` | `${number}s` | `${number} each` | `${number}s each`;
type Row = [id: string, name: string, dose: Dose, how: string, level?: 1 | 2 | 3, gear?: string];

const rows = (area: Area, use: MoveUse, list: Row[]): Move[] =>
  list.map(([id, name, dose, how, level = 1, gear = '']) => {
    const n = parseInt(dose, 10);
    const timed = /^\d+s/.test(dose);
    return { id, name, area, use, reps: timed ? null : n, seconds: timed ? n : null, eachSide: dose.endsWith('each'), level, gear, how };
  });

export const MOVES: Move[] = [
  /* ---------- getting ready ---------- */
  ...rows('Whole body', 'ready', [
    ['easy-cardio', 'Easy cardio', '180s', 'Bike, row, walk or jog. Easy enough to talk.'],
    ['easy-walk', 'Brisk walk', '120s', 'Walk a little faster than usual and swing your arms.'],
    ['jumping-jacks', 'Jumping jacks', '45s', 'Light on your toes. Step out one foot at a time for less bounce.'],
    ['seal-jacks', 'Seal jacks', '30s', 'A jumping jack with your arms opening and closing in front of your chest.'],
    ['march', 'March in place', '45s', 'Knees to hip height, arms swinging.'],
    ['high-knees', 'High knees', '30s', 'Run in place, knees up, quick feet.'],
    ['butt-kicks', 'Butt kicks', '20s', 'Run in place and bring your heels to your backside.'],
    ['jump-rope', 'Jump rope', '60s', 'Small, quiet hops. Pretend to hold a rope if you have none.', 1, 'Rope'],
    ['shadow-boxing', 'Shadow boxing', '45s', 'Loose punches, moving feet, turn your hips.'],
    ['a-skips', 'A-skips', '20s', 'Skip forward and drive one knee up at a time.'],
    ['side-shuffles', 'Side shuffles', '20s', 'Low hips, a few steps each way, feet never cross.'],
    ['mountain-climbers', 'Mountain climbers', '20s', 'In a push-up position, run your knees to your chest.'],
    ['inchworms', 'Inchworms', '5', 'Fold, walk your hands out to a push-up position, walk your feet back in.'],
    ['inchworm-push-up', 'Inchworm push-ups', '5', 'An inchworm with one push-up at the far end.', 2],
    ['bear-crawl', 'Bear crawl', '30s', 'On hands and toes, knees just off the floor, small opposite steps.'],
    ['crab-walk', 'Crab walk', '30s', 'Chest up, hips high, walk on your hands and feet.'],
    ['kick-throughs', 'Kick-throughs', '5 each', 'From a bear position, turn and kick one leg through under you. Open your chest.', 2],
    ['greatest-stretch', "World's greatest stretch", '4 each', 'Long lunge, elbow toward the floor, then turn and reach for the ceiling.'],
    ['down-up-dog', 'Down dog to up dog', '8', 'Hips high, then swing through to a long arch with your chest up.'],
    ['squat-to-stand', 'Squat to stand', '8', 'Hold your toes, sit into a deep squat with your chest up, then straighten your legs.'],
    ['burpees', 'Easy burpees', '6', 'Step back and step in instead of jumping. Smooth, not fast.'],
    ['get-up', 'Turkish get-up, light', '2 each', 'From lying to standing with a light weight held straight up. Eyes on it.', 3, 'Kettlebell'],
    ['light-set', 'Light set of your first exercise', '10', 'The same exercise at about half the weight, or an easier version. Slow and clean.'],
  ]),
  ...rows('Shoulders', 'ready', [
    ['arm-circles', 'Arm circles', '30s', 'Small to big, half forward, half back.'],
    ['shoulder-rolls', 'Shoulder rolls', '10', 'Up, back and down, slowly.'],
    ['shoulder-circles-slow', 'Slow shoulder circles', '4 each', 'Straight arm by your ear, then the biggest slow circle you can make without leaning.'],
    ['pass-throughs', 'Band pass-throughs', '10', 'Hold a band or stick wide and take it over your head to your back with straight arms.', 1, 'Band or stick'],
    ['pull-aparts', 'Band pull-aparts', '15', 'Straight arms, pull the band to your chest, squeeze your shoulder blades.', 1, 'Band'],
    ['external-rotations', 'Band external rotations', '12 each', 'Elbow tucked to your side, turn your hand outward against the band.', 1, 'Band'],
    ['band-face-pulls', 'Band face pulls', '15', 'Pull the band to your forehead, elbows high, thumbs back.', 1, 'Band'],
    ['wall-slides', 'Wall slides', '10', 'Forearms on the wall, slide up as high as you can with your ribs down.'],
    ['ytw', 'Y, T, W raises', '6', 'Lie face down and lift your arms in a Y, a T and a W. That is one.'],
    ['scap-push-ups', 'Scapular push-ups', '10', 'Push-up position, straight arms. Let your chest sink, then push the floor away.'],
    ['shoulder-taps', 'Shoulder taps', '10 each', 'Push-up position, touch the opposite shoulder without rocking.'],
    ['halos', 'Kettlebell halos', '5 each', 'Circle a light kettlebell close around your head.', 1, 'Kettlebell'],
    ['cuban-rotations', 'Cuban rotations, light', '10', 'Elbows up and out, rotate the weights to the ceiling, press, and back.', 2, 'Light dumbbells'],
    ['pike-shrugs', 'Pike shoulder shrugs', '10', 'Hips high like down dog, straight arms, push your shoulders to your ears.', 2],
    ['wall-handstand-ready', 'Wall handstand', '20s', 'Chest to the wall, push tall through your shoulders. Step down while you still can.', 2, 'Wall'],
    ['wall-shoulder-taps', 'Wall handstand shoulder taps', '5 each', 'Chest to the wall, shift your weight over one hand, tap with the other.', 3, 'Wall'],
    ['planche-lean-ready', 'Easy planche lean', '10s', 'Push-up position, fingers turned out, lean forward with locked elbows. Half effort.', 2],
    ['support-hold-ready', 'Support hold', '15s', 'On bars or rings: straight arms, shoulders down, body still.', 2, 'Bars or rings'],
    ['skin-the-cat-ready', 'Skin the cat', '3', 'From a hang, tuck and roll your hips back between your arms, then return slowly.', 3, 'Bar or rings'],
  ]),
  ...rows('Chest', 'ready', [
    ['chest-swings', 'Arm swings across the chest', '15', 'Hug yourself, then swing your arms wide open.'],
    ['easy-push-ups', 'Easy push-ups', '10', 'Hands on a bench or knees down if you like. Stop well before it is hard.'],
    ['band-press', 'Band chest press', '15', 'Band around your back, press forward, reach at the end.', 1, 'Band'],
  ]),
  ...rows('Back', 'ready', [
    ['dead-hang', 'Dead hang', '20s', 'Hang from a bar and let your shoulders open. Feet on the floor for less.', 1, 'Bar'],
    ['active-hang', 'Active hang', '15s', 'Hang with straight arms and pull your shoulders away from your ears.', 1, 'Bar'],
    ['scap-pull-ups', 'Scapular pull-ups', '8', 'Hang, straight arms, pull only your shoulder blades down. Then let go slowly.', 1, 'Bar'],
    ['arch-hangs', 'Arch hangs', '5', 'Hang, pull your shoulder blades back and lift your chest to the bar with straight arms.', 2, 'Bar'],
    ['band-pulldowns', 'Straight-arm band pulldowns', '12', 'Band overhead, straight arms, sweep it to your thighs.', 1, 'Band'],
    ['roll-upper-back', 'Foam roll upper back', '45s', 'Roller under your shoulder blades, hands behind your head, small rolls.', 1, 'Foam roller'],
  ]),
  ...rows('Wrists and arms', 'ready', [
    ['wrist-circles', 'Wrist circles', '30s', 'Clasp your hands and draw circles, half each way.'],
    ['wrist-rocks', 'Wrist rocks, fingers forward', '10', 'On all fours, palms flat, rock your shoulders past your fingers and back.'],
    ['wrist-rocks-back', 'Wrist rocks, fingers back', '10', 'Turn your fingers to your knees and rock back gently.'],
    ['wrist-rocks-side', 'Wrist rocks, fingers out', '10', 'Turn your fingers outward and rock from side to side.'],
    ['back-of-hand-rocks', 'Back-of-hand rocks', '8', 'Backs of your hands on the floor, very little weight, rock gently.', 2],
    ['palm-pulses', 'Palm pulses', '15', 'On all fours, keep your fingers down and lift your palms.'],
    ['finger-pulses', 'Finger pulses', '15', 'Open your hands wide and close them fast.'],
    ['knuckle-push-ups', 'Fist-to-palm push-ups', '6', 'On your knees, roll from fists to flat palms and back.', 3],
  ]),
  ...rows('Spine', 'ready', [
    ['cat-cow', 'Cat-cow', '8', 'On all fours, round your back up, then let it sink. Slowly.'],
    ['cat-cow-slow', 'Cat-cow, one bone at a time', '4', 'Move through your spine one piece at a time, tail to neck and back.', 2],
    ['thread-needle', 'Thread the needle', '6 each', 'On all fours, slide one arm under you, then open it to the ceiling.'],
    ['open-books', 'Open books', '6 each', 'On your side, knees bent, open your top arm to the floor behind you. Follow it with your eyes.'],
    ['bench-extension', 'Bench upper-back extension', '8', 'Kneel with your elbows on a bench, sit back and let your chest drop.', 1, 'Bench'],
    ['jefferson-light', 'Jefferson curls, light', '5', 'Stand on a step, roll down one bone at a time, roll back up. Very light and slow.', 3, 'Light weight'],
    ['segmented-bridge', 'Roll-up glute bridge', '6', 'Peel your back off the floor one bone at a time, and lay it down the same way.'],
  ]),
  ...rows('Core', 'ready', [
    ['dead-bugs', 'Dead bugs', '8 each', 'On your back, lower the opposite arm and leg. Keep your low back on the floor.'],
    ['bird-dogs', 'Bird dogs', '8 each', 'On all fours, reach the opposite arm and leg long. Hold a second.'],
    ['plank-ready', 'Plank', '30s', 'Elbows under your shoulders, squeeze your glutes, ribs down.'],
    ['side-plank-ready', 'Side plank', '20s each', 'Elbow under your shoulder, hips high, one straight line.'],
    ['hollow-ready', 'Hollow hold', '20s', 'On your back, low back pressed down, arms and legs long. Bend your knees for less.', 2],
    ['arch-ready', 'Arch hold', '20s', 'Face down, lift your arms, chest and straight legs. Squeeze your glutes.'],
    ['hollow-rocks', 'Hollow rocks', '10', 'Hold the hollow shape and rock like a chair. The shape never changes.', 2],
    ['curl-up', 'Curl-up', '6 each', 'One knee bent, hands under your low back, lift only your head and shoulders. Hold 5 seconds.'],
    ['leg-lift-compressions', 'Seated leg lifts', '10', 'Sit with straight legs, hands by your knees, lift both heels.', 3],
  ]),
  ...rows('Hips', 'ready', [
    ['leg-swings', 'Leg swings, front to back', '10 each', 'Hold a wall and swing one straight leg, a little higher each time.'],
    ['leg-swings-side', 'Leg swings, side to side', '10 each', 'Face the wall and swing one leg across you and out.'],
    ['hip-circles', 'Hip circles on all fours', '6 each', 'Draw a big circle with your knee. Keep your back still.'],
    ['open-gate', 'Open the gate', '8 each', 'Standing, lift your knee and open it to the side. Then close it.'],
    ['ninety-switches', '90/90 switches', '6 each', 'Sit with both knees bent to 90, and turn them to the other side. Hands behind you help.'],
    ['fire-hydrants', 'Fire hydrants', '10 each', 'On all fours, lift one bent knee to the side.'],
    ['squat-hold-ready', 'Deep squat hold', '30s', 'Sit as low as you can with your heels down. Push your knees out with your elbows.'],
    ['squat-reach', 'Deep squat reaches', '5 each', 'Sit in a deep squat, one hand on the floor, reach the other to the ceiling.'],
    ['lunge-pulses', 'Hip flexor lunge pulses', '8 each', 'Half kneeling, tuck your hips under, then rock forward and back.'],
    ['lunge-twist', 'Lunge with a twist', '5 each', 'Step into a lunge and turn your chest over the front leg.'],
    ['hip-airplanes', 'Hip airplanes', '5 each', 'Stand on one leg, chest forward, open and close your hips. Hold a wall at first.', 3],
  ]),
  ...rows('Glutes', 'ready', [
    ['glute-bridges', 'Glute bridges', '12', 'Heels close, push your hips up, squeeze for a second at the top.'],
    ['single-bridges', 'Single-leg glute bridges', '8 each', 'One foot down, the other knee held to your chest.', 2],
    ['band-walks', 'Banded side steps', '10 each', 'Band above your knees, stay low, small steps to the side.', 1, 'Loop band'],
    ['clamshells', 'Clamshells', '12 each', 'On your side, feet together, open your top knee.'],
    ['frog-pumps', 'Frog pumps', '15', 'Soles together, knees wide, push your hips up quickly.'],
  ]),
  ...rows('Quads', 'ready', [
    ['bodyweight-squats', 'Bodyweight squats', '12', 'Whole foot down, sit between your hips, stand tall.'],
    ['goblet-light', 'Goblet squats, light', '8', 'Hold a light weight at your chest and sit deep.', 1, 'Light weight'],
    ['reverse-lunges', 'Reverse lunges', '6 each', 'Step back, knee toward the floor, push through the front heel.'],
    ['split-squat-hold', 'Split squat hold', '15s each', 'Sit at the bottom of a lunge, back knee just off the floor.'],
    ['step-ups', 'Easy step-ups', '8 each', 'Whole foot on the step, stand up without pushing off the floor.', 1, 'Step'],
    ['jump-squats-ready', 'Jump squats', '5', 'Quick dip, jump high, land softly. Rest between them.', 2],
    ['short-reverse-nordics', 'Short reverse Nordics', '6', 'Kneel tall and lean back from your knees with your hips open. Only as far as it feels good.', 2],
  ]),
  ...rows('Hamstrings', 'ready', [
    ['hip-hinges', 'Hip hinges', '10', 'Soft knees, push your hips back until you feel your hamstrings, stand tall.'],
    ['toy-soldiers', 'Straight-leg kicks', '10 each', 'Walk and kick a straight leg up to your hand.'],
    ['scoops', 'Hamstring scoops', '8 each', 'Heel out in front, toes up, sweep both hands past your foot.'],
    ['single-leg-reach', 'Single-leg reaches', '6 each', 'Balance on one leg and reach forward as the other goes back.'],
    ['elephant-walks', 'Elephant walks', '20', 'Fold with your hands on the floor or blocks, and straighten one knee at a time.'],
    ['walkouts', 'Hamstring walkouts', '5', 'From a bridge, walk your heels away in small steps and back.', 2],
    ['light-deadlifts', 'Kettlebell deadlifts, light', '8', 'Push your hips back, flat back, stand tall.', 1, 'Kettlebell'],
    ['light-swings', 'Kettlebell swings, light', '10', 'Snap your hips. The arms only guide it.', 1, 'Kettlebell'],
  ]),
  ...rows('Inner thighs', 'ready', [
    ['adductor-rocks', 'Adductor rocks', '8 each', 'On all fours, one leg straight out to the side, sit your hips back.'],
    ['frog-rocks', 'Frog rocks', '10', 'Knees wide on the floor, rock your hips back and forward.'],
    ['cossacks-ready', 'Cossack squats', '6 each', 'Wide stance, sit over one leg and keep the other straight.', 2],
  ]),
  ...rows('Calves and ankles', 'ready', [
    ['ankle-rocks', 'Ankle rocks', '10 each', 'Half kneeling, push your knee past your toes with your heel down.'],
    ['ankle-circles', 'Ankle circles', '8 each', 'Big slow circles, both ways.'],
    ['calf-raises-ready', 'Calf raises', '15', 'All the way up, all the way down.'],
    ['tib-raises-ready', 'Toe raises against a wall', '15', 'Back on the wall, feet out in front, lift your toes.', 1, 'Wall'],
    ['pogos', 'Pogo hops', '20', 'Small, stiff, quick hops from your ankles.'],
  ]),

  /* ---------- stretches ---------- */
  ...rows('Chest', 'stretch', [
    ['doorway-chest', 'Doorway chest stretch', '30s', 'Forearms on the door frame, step through until your chest opens.', 1, 'Doorway'],
    ['floor-chest', 'Floor chest stretch', '30s each', 'Face down, one arm out to the side, roll gently over it.'],
    ['hands-behind', 'Hands clasped behind you', '30s', 'Clasp your hands behind your back, straighten your arms and lift them.'],
  ]),
  ...rows('Shoulders', 'stretch', [
    ['cross-body', 'Cross-body shoulder stretch', '30s each', 'Pull one arm across your chest. Keep that shoulder down.'],
    ['sleeper', 'Sleeper stretch', '30s each', 'On your side, elbow in front of you, press your hand gently to the floor.'],
    ['puppy-pose', 'Puppy pose', '45s', 'On your knees with your hips high, walk your hands forward and let your chest sink.'],
    ['shoulder-extension', 'Seated shoulder extension', '30s', 'Sit with your hands behind you, fingers back, and slide your hips forward.', 2],
    ['behind-back-reach', 'Hands behind your back, one up, one down', '30s each', 'Reach one hand over your shoulder and one from below. Use a towel between them.', 2, 'Towel'],
    ['wall-shoulder-opener', 'Hands-on-wall shoulder opener', '45s', 'Hands high on a wall, step back, straight arms, let your chest sink to it.', 2, 'Wall'],
    ['german-hang', 'German hang', '15s', 'From skin the cat, hang with your arms behind you. Ease in with your toes on the floor.', 3, 'Low bar or rings'],
  ]),
  ...rows('Back', 'stretch', [
    ['childs-pose', "Child's pose", '45s', 'Sit back on your heels, arms long, forehead down. Breathe into your back.'],
    ['side-childs-pose', "Child's pose to the side", '30s each', "From child's pose, walk both hands to one side."],
    ['lat-stretch', 'Lat stretch on a post', '30s each', 'Hold a post or door frame, sit your hips back and away.', 1, 'Post or door frame'],
    ['hang-stretch', 'Long hang', '30s', 'Hang from a bar and breathe out slowly.', 1, 'Bar'],
    ['upper-back-hug', 'Upper-back hug', '30s', 'Reach around yourself, round your upper back and push it away from your hands.'],
    ['neck-side', 'Side neck stretch', '30s each', 'Ear toward your shoulder. The weight of your hand is enough.'],
  ]),
  ...rows('Wrists and arms', 'stretch', [
    ['triceps-stretch', 'Overhead triceps stretch', '30s each', 'Hand down your back, push that elbow gently with the other hand.'],
    ['biceps-wall', 'Biceps wall stretch', '30s each', 'Palm on the wall behind you at shoulder height, turn away from it.', 1, 'Wall'],
    ['forearm-under', 'Forearm stretch, palm up', '30s each', 'Straight arm, palm up, pull your fingers down and back.'],
    ['forearm-top', 'Forearm stretch, palm down', '30s each', 'Straight arm, bend your wrist and pull the back of your hand toward you.'],
    ['prayer', 'Prayer stretch', '30s', 'Palms together at your chest, lower your hands until your forearms are level.'],
  ]),
  ...rows('Spine', 'stretch', [
    ['cobra', 'Cobra', '30s', 'Face down, press your chest up. Keep your hips on the floor and your neck long.'],
    ['sphinx', 'Sphinx', '45s', 'Face down on your forearms, chest forward and up.'],
    ['lying-twist', 'Lying twist', '30s each', 'On your back, let one bent knee fall across you. Both shoulders stay down.'],
    ['seated-twist', 'Seated twist', '30s each', 'Cross one leg over, sit tall, turn toward the bent knee.'],
    ['knees-to-chest', 'Knees to chest', '30s', 'On your back, hug both knees and rock a little.'],
    ['side-bend', 'Standing side bend', '30s each', 'One arm overhead, lean away, push that hip out.'],
    ['jefferson-stretch', 'Jefferson curl hold', '30s', 'Roll down one bone at a time with a light weight and hang at the bottom.', 3, 'Light weight'],
    ['bridge-hold', 'Full bridge', '20s', 'Hands by your ears, push up, straighten your legs toward your shoulders.', 3],
    ['bridge-feet-up', 'Bridge with your feet up', '20s', 'Feet on a bench, push your shoulders past your hands. This one opens the shoulders.', 3, 'Bench'],
    ['wall-walk-bridge', 'Wall walk into a bridge', '3', 'Back to a wall, reach overhead and walk your hands down it, then up.', 3, 'Wall'],
  ]),
  ...rows('Hips', 'stretch', [
    ['hip-flexor', 'Half-kneeling hip flexor stretch', '30s each', 'Squeeze the back glute and tuck your hips before you lean forward.'],
    ['couch-stretch', 'Couch stretch', '45s each', 'Back shin up a wall or couch, squeeze that glute, chest up.', 2, 'Wall or couch'],
    ['ninety-hold', '90/90 stretch', '45s each', 'Both knees at 90, sit tall and lean over the front shin.'],
    ['lizard', 'Lizard', '45s each', 'Long lunge, both hands inside the front foot, sink your hips. Forearms down for more.', 2],
    ['happy-baby', 'Happy baby', '45s', 'On your back, hold your feet and pull your knees toward your armpits.'],
    ['squat-hold', 'Deep squat hold', '60s', 'Sit low, heels down, elbows pushing your knees out. Hold something if you tip back.'],
    ['front-split-blocks', 'Front split on blocks', '60s each', 'Hands on blocks, hips square, slide the front heel forward. Stop where you can still breathe.', 2, 'Blocks'],
    ['front-split', 'Front split', '60s each', 'Hips square, front knee up, back knee down. Squeeze both legs together, then relax lower.', 3],
    ['king-lunge', 'Lunge with your back foot held', '30s each', 'Kneeling lunge, reach back and pull your heel in. Hips stay tucked.', 3],
  ]),
  ...rows('Glutes', 'stretch', [
    ['figure-four', 'Figure four', '30s each', 'On your back, ankle on the other knee, pull that thigh in.'],
    ['pigeon', 'Pigeon', '45s each', 'Front shin across you, back leg long, hips level. Fold forward for more.', 2],
    ['bench-pigeon', 'Pigeon on a bench', '45s each', 'Shin on a bench, stand on the other leg, lean over it with a flat back.', 1, 'Bench'],
  ]),
  ...rows('Quads', 'stretch', [
    ['standing-quad', 'Standing quad stretch', '30s each', 'Heel to your backside, knees together, tuck your hips.'],
    ['side-quad', 'Side-lying quad stretch', '30s each', 'On your side, hold your top foot and push your hips forward.'],
    ['kneeling-lean', 'Kneeling lean-back', '20s', 'Kneel, squeeze your glutes and lean back in one line.', 2],
    ['saddle', 'Saddle', '45s', 'Sit between your heels and lean back onto your hands or elbows. Skip it if your knees complain.', 3],
  ]),
  ...rows('Hamstrings', 'stretch', [
    ['lying-hamstring', 'Lying hamstring stretch', '30s each', 'On your back, strap or towel round your foot, straighten your knee.', 1, 'Strap or towel'],
    ['heel-up-hamstring', 'Heel-up hamstring stretch', '30s each', 'Heel on a bench, tall chest, tip forward from your hips.', 1, 'Bench'],
    ['half-split', 'Half split', '45s each', 'From a kneeling lunge, sit back over your heel and straighten the front leg.'],
    ['forward-fold', 'Standing forward fold', '45s', 'Fold from your hips, let your head hang. Bend your knees as much as you need.'],
    ['down-dog', 'Downward dog', '45s', 'Hips high, long back, press your heels toward the floor.'],
    ['pike', 'Seated pike', '60s', 'Straight legs, tip your hips forward, then reach. Chest to your thighs, not head to your knees.', 2],
    ['pike-pnf', 'Pike, push and relax', '60s', 'Press your heels down for 10 seconds, relax, go deeper for 20. Do it twice.', 3],
    ['wall-split', 'Standing split on a wall', '30s each', 'Hands on the floor, slide one leg up the wall and bring your chest to the other.', 3, 'Wall'],
  ]),
  ...rows('Inner thighs', 'stretch', [
    ['butterfly', 'Butterfly', '45s', 'Soles together, sit tall, knees heavy. Lean forward from your hips.'],
    ['frog', 'Frog stretch', '60s', 'Knees wide, shins turned out, rock your hips back and hold.', 2],
    ['straddle-fold', 'Standing wide fold', '45s', 'Feet wide, fold from your hips, hands on the floor or blocks.'],
    ['cossack-hold', 'Cossack hold', '30s each', 'Sit over one leg, the other straight with its toes up.', 2],
    ['horse-stance', 'Horse stance', '30s', 'Feet very wide, thighs level, back upright. This one builds the strength for splits.', 2],
    ['pancake', 'Pancake', '60s', 'Sit with your legs wide, tip your hips forward, walk your hands out. Sit on a cushion to start.', 2],
    ['pancake-good-mornings', 'Pancake good mornings', '8', 'Legs wide, fold forward and sit up again with a flat back. Hold a light weight for more.', 3],
    ['pancake-pnf', 'Pancake, push and relax', '60s', 'Press your heels down for 10 seconds, relax, go deeper for 20. Do it twice.', 3],
    ['middle-split', 'Middle split', '60s', 'Slide your feet apart with your hands down in front, hips in line with your feet.', 3],
  ]),
  ...rows('Calves and ankles', 'stretch', [
    ['wall-calf', 'Calf stretch, straight knee', '30s each', 'Hands on a wall, back heel down, lean in.', 1, 'Wall'],
    ['wall-calf-bent', 'Calf stretch, bent knee', '30s each', 'The same with the back knee bent. You feel it lower down.', 1, 'Wall'],
    ['toe-sit', 'Toe sit', '30s', 'Kneel with your toes tucked under and sit back on your heels.'],
  ]),
  ...rows('Whole body', 'stretch', [
    ['roll-quads', 'Foam roll quads', '45s each', 'Slowly from hip to knee. Stay on the tender spots and breathe.', 1, 'Foam roller'],
    ['roll-glutes', 'Foam roll glutes', '45s each', 'Sit on the roller, ankle on your knee, lean to that side.', 1, 'Foam roller'],
    ['roll-lats', 'Foam roll lats', '30s each', 'On your side, roller just under your armpit, small rolls.', 1, 'Foam roller'],
    ['roll-calves', 'Foam roll calves', '45s each', 'One calf on the roller, the other leg on top.', 1, 'Foam roller'],
  ]),
  ...rows('Breathing', 'stretch', [
    ['slow-walk', 'Slow walk', '120s', 'Walk until your breathing is easy again.'],
    ['long-exhales', 'Long breaths out', '60s', 'In through your nose for 4, out for 8. Shoulders heavy.'],
    ['box-breathing', 'Box breathing', '60s', 'In for 4, hold for 4, out for 4, hold for 4.'],
    ['legs-up-wall', 'Legs up the wall', '120s', 'Lie down with your legs up a wall, arms wide. Nothing else to do.', 1, 'Wall'],
  ]),
];

const byId = new Map(MOVES.map((m) => [m.id, m]));
export const moveById = (id: string | undefined): Move | undefined => (id ? byId.get(id) : undefined);
