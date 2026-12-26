import type { ExerciseKind } from './db';

/**
 * The exercise library (W-33): everything you can add, with how to do it in a
 * line. It is not in your data: an exercise joins yours the moment you use it,
 * with the fixed id here, or the one you already have by that name. So it can
 * grow without touching anything you made or logged.
 */
export type Level = 1 | 2 | 3;
export const LEVEL_NAME: Record<Level, string> = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };

export interface LibraryExercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  kind: ExerciseKind;
  level: Level;
  how: string;
  hasDistance?: boolean;
  met?: number;
}

const KIND: Record<'w' | 'b' | 't', ExerciseKind> = { w: 'weight', b: 'bodyweight', t: 'timed' };
const slug = (name: string) => `lib-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
type Row = [name: string, equipment: string, kind: 'w' | 'b' | 't', level: Level, how: string];
const group = (muscleGroup: string, list: Row[]): LibraryExercise[] =>
  list.map(([name, equipment, kind, level, how]) => ({ id: slug(name), name, muscleGroup, equipment, kind: KIND[kind], level, how }));

export const LIBRARY: LibraryExercise[] = [
  ...group('Chest', [
    ['Bench press', 'Barbell', 'w', 2, 'Shoulder blades back and down, bar to your lower chest, press up and slightly back.'],
    ['Incline barbell bench press', 'Barbell', 'w', 2, 'Bench at about 30 degrees, bar to your upper chest.'],
    ['Decline bench press', 'Barbell', 'w', 2, 'Hook your feet, bar to your lower chest, elbows at about 45 degrees.'],
    ['Paused bench press', 'Barbell', 'w', 2, 'Hold the bar still on your chest for 2 seconds, then press.'],
    ['Floor press', 'Barbell', 'w', 2, 'Lying on the floor, lower until your upper arms rest, then press.'],
    ['Dumbbell press', 'Dumbbell', 'w', 1, 'Lower to the sides of your chest, press up and together.'],
    ['Incline dumbbell press', 'Dumbbell', 'w', 1, 'Bench at about 30 degrees, elbows a little below your shoulders at the bottom.'],
    ['Dumbbell fly', 'Dumbbell', 'w', 1, 'Soft elbows, open wide until your chest stretches, hug back up.'],
    ['Machine chest press', 'Machine', 'w', 1, 'Handles at mid-chest, shoulders back, press without shrugging.'],
    ['Machine fly', 'Machine', 'w', 1, 'Chest up, bring your elbows together, slow on the way back.'],
    ['Cable fly', 'Cable', 'w', 1, 'Soft elbows, hands meet in front of your chest.'],
    ['Low-to-high cable fly', 'Cable', 'w', 1, 'From low pulleys, sweep up to chin height. For the upper chest.'],
    ['Wall push-up', 'Bodyweight', 'b', 1, 'Hands on a wall, body straight, chest to the wall.'],
    ['Incline push-up', 'Bodyweight', 'b', 1, 'Hands on a bench or bar. The lower it is, the harder.'],
    ['Push-up', 'Bodyweight', 'b', 1, 'One straight line, chest to the floor, elbows about 45 degrees out.'],
    ['Decline push-up', 'Bodyweight', 'b', 2, 'Feet on a bench, body straight.'],
    ['Ring push-up', 'Rings', 'b', 2, 'Rings just off the floor. Turn your hands out at the top.'],
    ['Deficit push-up', 'Bodyweight', 'b', 2, 'Hands on blocks or handles, chest below your hands.'],
    ['Clap push-up', 'Bodyweight', 'b', 2, 'Push hard enough to leave the floor. Land with soft elbows.'],
    ['Archer push-up', 'Bodyweight', 'b', 2, 'Wide hands, lower to one side, the other arm stays straight.'],
    ['Typewriter push-up', 'Bodyweight', 'b', 3, 'Stay low and slide your chest from one hand to the other.'],
    ['Raised one-arm push-up', 'Bodyweight', 'b', 3, 'One hand on a bench, feet wide, hips square.'],
    ['One-arm push-up', 'Bodyweight', 'b', 3, 'Feet wide, hand under your chest, no twist in your hips.'],
    ['Dip', 'Bodyweight', 'b', 2, 'Lean forward a little, shoulders just below your elbows, lock out.'],
    ['Negative dip', 'Bodyweight', 'b', 1, 'Step up to the top and lower for 5 seconds.'],
    ['Straight-bar dip', 'Bodyweight', 'b', 2, 'On top of one bar, chest over it, lower until it touches your stomach.'],
    ['Ring support hold', 'Rings', 't', 2, 'Straight arms, rings turned out, shoulders down, still.'],
    ['Ring dip', 'Rings', 'b', 3, 'Rings close to your body, full depth, turn out at the top.'],
    ['Bulgarian ring dip', 'Rings', 'b', 3, 'Rings turned out and wide at the bottom, elbows open.'],
  ]),
  ...group('Shoulders', [
    ['Overhead press', 'Barbell', 'w', 2, 'Squeeze your glutes, press past your face, head through at the top.'],
    ['Push press', 'Barbell', 'w', 2, 'Short dip of the knees, drive, and finish with your arms.'],
    ['Z press', 'Barbell', 'w', 3, 'Press sitting on the floor with straight legs. No help from your back.'],
    ['Shoulder press', 'Dumbbell', 'w', 1, 'From your ears to overhead, ribs down.'],
    ['Arnold press', 'Dumbbell', 'w', 1, 'Start with your palms facing you and turn them as you press.'],
    ['Machine shoulder press', 'Machine', 'w', 1, 'Seat so the handles start at your ears.'],
    ['Landmine press', 'Barbell', 'w', 1, 'One end of the bar in a corner, press up and forward with one arm.'],
    ['Kettlebell press', 'Kettlebell', 'w', 2, 'Bell on your forearm, straight wrist, press close to your head.'],
    ['Cable lateral raise', 'Cable', 'w', 1, 'Lead with your elbow to shoulder height, slow down.'],
    ['Dumbbell lateral raise', 'Dumbbell', 'w', 1, 'A little in front of you, elbows lead, stop at shoulder height.'],
    ['Machine lateral raise', 'Machine', 'w', 1, 'Push with your elbows, not your hands.'],
    ['Front raise', 'Dumbbell', 'w', 1, 'Straight arms to eye height without swinging.'],
    ['Rear delt fly', 'Machine', 'w', 1, 'Wide arms back, shoulder blades quiet.'],
    ['Dumbbell rear delt fly', 'Dumbbell', 'w', 1, 'Chest down on a bench, thumbs up, wide arms.'],
    ['Face pulls', 'Cable', 'w', 1, 'Rope to your forehead, elbows high, thumbs back.'],
    ['Y raise', 'Dumbbell', 'w', 1, 'Chest on an incline bench, lift your arms in a Y, thumbs up.'],
    ['Cuban press', 'Dumbbell', 'w', 2, 'Row to your chest, rotate up, press. Light.'],
    ['Band external rotation', 'Band', 'b', 1, 'Elbow at your side, turn your hand out against the band.'],
    ['Pike push-up', 'Bodyweight', 'b', 2, 'Hips high, lower the top of your head in front of your hands.'],
    ['Raised pike push-up', 'Bodyweight', 'b', 2, 'The same with your feet on a box. Aim for hips over shoulders.'],
    ['Wall handstand push-up negative', 'Bodyweight', 'b', 2, 'Kick up to a wall and lower for 3 to 5 seconds onto a mat.'],
    ['Wall handstand push-up', 'Bodyweight', 'b', 3, 'Back or chest to the wall, head in front of your hands, press tall.'],
    ['Deficit handstand push-up', 'Bodyweight', 'b', 3, 'Hands on blocks or handles, so your head goes below them.'],
    ['Handstand push-up', 'Bodyweight', 'b', 3, 'No wall. Shoulders move forward as you go down.'],
    ['90-degree push-up', 'Bodyweight', 'b', 3, 'From a handstand, lower to a bent-arm planche and press back up.'],
    ['Chest-to-wall handstand', 'Bodyweight', 't', 1, 'Walk your feet up a wall, hands close to it, push tall, ribs in.'],
    ['Handstand toe pulls', 'Bodyweight', 'b', 2, 'Chest to the wall, press your fingers down until your toes leave the wall.'],
    ['Handstand', 'Bodyweight', 't', 2, 'Balance with your fingers. Straight elbows, shoulders by your ears, eyes between your hands.'],
    ['Straddle press to handstand', 'Bodyweight', 'b', 3, 'From a wide fold, lean your shoulders forward and float your legs up.'],
    ['One-arm handstand', 'Bodyweight', 't', 3, 'Legs wide, shift over one shoulder, lighten the other hand finger by finger.'],
    ['Planche lean', 'Bodyweight', 't', 1, 'Push-up position, locked elbows, round your upper back, lean your shoulders past your wrists.'],
    ['Frog stand', 'Bodyweight', 't', 1, 'Knees on your upper arms, tip forward until your feet float.'],
    ['Pseudo planche push-up', 'Bodyweight', 'b', 2, 'Hands by your waist, stay leaning forward the whole push-up.'],
    ['Tuck planche', 'Bodyweight', 't', 2, 'Straight arms, knees to your chest, hips at shoulder height.'],
    ['Advanced tuck planche', 'Bodyweight', 't', 3, 'Open your hips so your back is flat, knees behind your elbows.'],
    ['Tuck planche push-up', 'Bodyweight', 'b', 3, 'Keep your hips level with your shoulders as you bend your arms.'],
    ['Straddle planche', 'Bodyweight', 't', 3, 'Legs wide and straight, hips level, elbows locked.'],
    ['Full planche', 'Bodyweight', 't', 3, 'Legs together, one line from shoulders to toes.'],
    ['Elbow lever', 'Bodyweight', 't', 2, 'Elbows into your stomach, tip forward, body long.'],
  ]),
  ...group('Back', [
    ['Lat pulldown', 'Cable', 'w', 1, 'Chest up, pull your elbows to your sides, bar to your collarbone.'],
    ['Close-grip pulldown', 'Cable', 'w', 1, 'Palms facing each other, elbows close to your body.'],
    ['Straight-arm pulldown', 'Cable', 'w', 1, 'Arms almost straight, sweep the bar to your thighs.'],
    ['Machine row', 'Machine', 'w', 1, 'Chest on the pad, pull your elbows back, pause.'],
    ['Cable row', 'Cable', 'w', 1, 'Sit tall, handle to your stomach, no rocking.'],
    ['Barbell row', 'Barbell', 'w', 2, 'Hinge until your back is nearly level, bar to your lower ribs.'],
    ['Pendlay row', 'Barbell', 'w', 2, 'Each rep starts from the floor with a flat back.'],
    ['T-bar row', 'Barbell', 'w', 2, 'Flat back, handle to your chest, elbows back.'],
    ['Seal row', 'Dumbbell', 'w', 2, 'Lie face down on a high bench and row, so nothing can swing.'],
    ['One-arm dumbbell row', 'Dumbbell', 'w', 1, 'Hand on a bench, pull your elbow to your hip.'],
    ['Chest-supported row', 'Dumbbell', 'w', 1, 'Chest on an incline bench, pull and squeeze.'],
    ['Dumbbell pullover', 'Dumbbell', 'w', 1, 'Lying on a bench, soft elbows, lower behind your head until your lats stretch.'],
    ['Rack pull', 'Barbell', 'w', 2, 'A deadlift from knee height. Flat back, stand tall.'],
    ['Inverted row', 'Bodyweight', 'b', 1, 'Under a low bar, body straight, chest to the bar.'],
    ['Feet-raised inverted row', 'Bodyweight', 'b', 2, 'The same with your heels on a bench.'],
    ['Ring row', 'Rings', 'b', 1, 'Walk your feet forward to make it harder. Turn your palms in as you pull.'],
    ['Scapular pull-up', 'Bodyweight', 'b', 1, 'Hang with straight arms and pull only your shoulder blades down.'],
    ['Band-assisted pull-up', 'Band', 'b', 1, 'Foot or knee in a band. Use a thinner one as you get stronger.'],
    ['Negative pull-up', 'Bodyweight', 'b', 1, 'Jump to the top and lower for 5 seconds or more.'],
    ['Pull-up', 'Bodyweight', 'b', 2, 'From a full hang, chin over the bar, elbows to your ribs.'],
    ['Wide-grip pull-up', 'Bodyweight', 'b', 2, 'Hands wider than your shoulders, chest up.'],
    ['L-sit pull-up', 'Bodyweight', 'b', 3, 'Legs straight out in front the whole time.'],
    ['Chest-to-bar pull-up', 'Bodyweight', 'b', 2, 'Pull until your chest touches. Lean back a little.'],
    ['Archer pull-up', 'Bodyweight', 'b', 3, 'Pull to one hand while the other arm goes straight.'],
    ['Typewriter pull-up', 'Bodyweight', 'b', 3, 'Chin over the bar, slide from hand to hand.'],
    ['One-arm pull-up negative', 'Bodyweight', 'b', 3, 'From the top, lower on one arm as slowly as you can.'],
    ['One-arm pull-up', 'Bodyweight', 'b', 3, 'From a full hang on one arm. The skill of years: keep your elbows healthy.'],
    ['Explosive pull-up', 'Bodyweight', 'b', 2, 'Pull as fast as you can, bar to your stomach.'],
    ['Band-assisted muscle-up', 'Band', 'b', 2, 'Pull high, then lean over the bar fast. The band helps at the turn.'],
    ['Negative muscle-up', 'Bodyweight', 'b', 2, 'From the top, lower slowly through the turn into a hang.'],
    ['Bar muscle-up', 'Bodyweight', 'b', 3, 'Pull the bar low, chest over it, both elbows up together, press.'],
    ['Ring muscle-up', 'Rings', 'b', 3, 'False grip, rings close, pull to your chest, roll through, press. No swing.'],
    ['Tuck front lever', 'Bodyweight', 't', 2, 'Hang, straight arms, pull back until your back is level, knees to your chest.'],
    ['Advanced tuck front lever', 'Bodyweight', 't', 2, 'Open your hips to 90 degrees and flatten your back.'],
    ['Tuck front lever row', 'Bodyweight', 'b', 2, 'Hold the tuck lever and pull your hips to the bar.'],
    ['One-leg front lever', 'Bodyweight', 't', 3, 'One leg long, one tucked. Do both sides.'],
    ['Straddle front lever', 'Bodyweight', 't', 3, 'Straight legs, wide apart. Closer is harder.'],
    ['Front lever raise', 'Bodyweight', 'b', 3, 'From a hang, straight arms, lift your whole body level and lower it.'],
    ['Front lever', 'Bodyweight', 't', 3, 'Level from shoulders to toes, straight arms, shoulders pulled down.'],
    ['Front lever row', 'Bodyweight', 'b', 3, 'Pull the bar to your waist and stay level.'],
    ['Ice cream maker', 'Bodyweight', 'b', 3, 'From the top of a pull-up, straighten your arms into a front lever, and pull back.'],
    ['Tuck back lever', 'Bodyweight', 't', 2, 'From skin the cat, stop level and facing the floor, knees tucked.'],
    ['Advanced tuck back lever', 'Bodyweight', 't', 2, 'The same with your hips open and your back flat.'],
    ['Straddle back lever', 'Bodyweight', 't', 3, 'Straight legs apart, glutes tight, no arch.'],
    ['Back lever', 'Bodyweight', 't', 3, 'Legs together, level, facing the floor. Straight arms.'],
  ]),
  ...group('Traps', [
    ['Dumbbell shrugs', 'Dumbbell', 'w', 1, 'Straight up to your ears, pause, slow down.'],
    ['Barbell shrugs', 'Barbell', 'w', 1, 'Heavy, straight arms, no rolling.'],
    ['Upright row', 'Cable', 'w', 1, 'Wide grip, elbows to shoulder height and no higher.'],
    ["Farmer's carry", 'Dumbbell', 'w', 1, 'Heavy weights, tall, short quick steps. Count your steps as reps.'],
  ]),
  ...group('Biceps', [
    ['Barbell curl', 'Barbell', 'w', 1, 'Elbows still at your sides, no swinging.'],
    ['EZ-bar curl', 'EZ bar', 'w', 1, 'Easier on your wrists. Slow on the way down.'],
    ['Dumbbell curl', 'Dumbbell', 'w', 1, 'Turn your palms up as you lift.'],
    ['Preacher curl', 'EZ bar', 'w', 1, 'Upper arms on the pad, almost straight at the bottom.'],
    ['Incline curl', 'Dumbbell', 'w', 1, 'Lie back, let your arms hang behind you, curl.'],
    ['Hammer curl', 'Dumbbell', 'w', 1, 'Thumbs up all the way.'],
    ['Cable curl', 'Cable', 'w', 1, 'Step back so the cable pulls all the way down.'],
    ['Behind-the-body cable curl', 'Cable', 'w', 1, 'Face away from the cable, arm behind you, curl without moving your elbow.'],
    ['Spider curl', 'Dumbbell', 'w', 1, 'Chest on an incline bench, arms hanging straight down.'],
    ['Concentration curl', 'Dumbbell', 'w', 1, 'Elbow on the inside of your thigh.'],
    ['Chin-up', 'Bodyweight', 'b', 2, 'Palms facing you, full hang to chin over the bar.'],
    ['Ring biceps curl', 'Rings', 'b', 2, 'Lean back, straight body, curl your forehead to your hands.'],
    ['Pelican curl', 'Rings', 'b', 3, 'From a ring support, open your arms behind you with palms down, and curl back.'],
  ]),
  ...group('Triceps', [
    ['Close-grip bench press', 'Barbell', 'w', 2, 'Hands at shoulder width, elbows close.'],
    ['Dumbbell skull crushers', 'Dumbbell', 'w', 1, 'Upper arms still, lower beside your ears.'],
    ['Rope tricep extensions', 'Cable', 'w', 1, 'Elbows at your sides, spread the rope at the bottom.'],
    ['Tricep pushdown', 'Cable', 'w', 1, 'Elbows still, lock out, slow up.'],
    ['Overhead cable tricep extension', 'Cable', 'w', 1, 'Elbows by your head, stretch at the back.'],
    ['Dumbbell overhead extension', 'Dumbbell', 'w', 1, 'One weight in both hands, lower behind your head.'],
    ['Tricep kickback', 'Dumbbell', 'w', 1, 'Flat back, upper arm level, straighten and hold.'],
    ['JM press', 'Barbell', 'w', 3, 'Between a close-grip press and a skull crusher. Bar toward your chin.'],
    ['Bench dip', 'Bodyweight', 'b', 1, 'Hands behind you on a bench, hips close to it.'],
    ['Diamond push-up', 'Bodyweight', 'b', 2, 'Hands together under your chest, elbows close.'],
    ['Bodyweight skull crusher', 'Bodyweight', 'b', 2, 'Hands on a low bar, bend only your elbows until your head is under it.'],
    ['Tiger-bend push-up', 'Bodyweight', 'b', 3, 'From a push-up, drop onto your forearms and press back up.'],
  ]),
  ...group('Forearms', [
    ['Wrist curls', 'Dumbbell', 'w', 1, 'Forearm on a bench, palm up, let it roll to your fingers.'],
    ['Reverse wrist curl', 'Dumbbell', 'w', 1, 'Palm down, lift the back of your hand.'],
    ['Reverse curl', 'EZ bar', 'w', 1, 'Palms down, elbows still.'],
    ['Wrist roller', 'Weight on a rope', 'w', 1, 'Roll the weight all the way up and back down.'],
    ['Plate pinch', 'Plates', 't', 1, 'Smooth sides out, hold with fingers and thumb.'],
    ['Dead hang', 'Bodyweight', 't', 1, 'Hang from a bar with straight arms. Breathe.'],
    ['Towel hang', 'Bodyweight', 't', 2, 'Hang from two towels over a bar.'],
    ['False-grip hang', 'Rings', 't', 2, 'Wrists over the rings, arms as straight as you can.'],
    ['One-arm hang', 'Bodyweight', 't', 2, 'Shoulder pulled down, no spinning.'],
  ]),
  ...group('Quads', [
    ['Squat', 'Barbell', 'w', 2, 'Big breath, sit between your hips, knees over your toes, stand up hard.'],
    ['Front squat', 'Barbell', 'w', 2, 'Elbows high, bar on your shoulders, stay upright.'],
    ['Paused squat', 'Barbell', 'w', 2, 'Hold the bottom for 2 seconds. Stay tight.'],
    ['Box squat', 'Barbell', 'w', 2, 'Sit back to a box, stay tight, stand up.'],
    ['Overhead squat', 'Barbell', 'w', 3, 'Wide grip, bar over your heels the whole way.'],
    ['Zercher squat', 'Barbell', 'w', 3, 'Bar in the bend of your elbows, chest up.'],
    ['Goblet squat', 'Dumbbell', 'w', 1, 'Weight at your chest, elbows inside your knees.'],
    ['Leg press', 'Machine', 'w', 1, 'Whole foot on the plate, as deep as your low back stays down.'],
    ['Hack squat', 'Machine', 'w', 1, 'Back flat on the pad, deep, slow down.'],
    ['Belt squat', 'Machine', 'w', 1, 'Weight on your hips, so your back rests.'],
    ['Leg extension', 'Machine', 'w', 1, 'Pause at the top, slow down.'],
    ['Walking lunges', 'Dumbbell', 'w', 1, 'Long steps, back knee just off the floor.'],
    ['Reverse lunge', 'Dumbbell', 'w', 1, 'Step back, stay over the front foot.'],
    ['Split squat', 'Dumbbell', 'w', 1, 'Feet stay where they are, straight down and up.'],
    ['Bulgarian split squat', 'Dumbbell', 'w', 2, 'Back foot on a bench, most of the weight on the front.'],
    ['Deep split squat', 'Bodyweight', 'b', 2, 'Front knee far past your toes, back leg straight, hamstring on your calf.'],
    ['Step-up', 'Dumbbell', 'w', 1, 'Whole foot on the box, no push from the floor.'],
    ['Trap-bar deadlift', 'Trap bar', 'w', 1, 'Stand inside, chest up, push the floor away.'],
    ['Patrick step-up', 'Bodyweight', 'b', 1, 'On a low step, tap your heel forward to the floor, knee over your toes.'],
    ['Wall sit', 'Bodyweight', 't', 1, 'Back on a wall, thighs level, weight in your heels.'],
    ['Box jump', 'Box', 'b', 2, 'Jump, land softly, stand up, step down.'],
    ['Jump squat', 'Bodyweight', 'b', 2, 'Fast up, quiet landing.'],
    ['Sissy squat', 'Bodyweight', 'b', 3, 'Lean back in one line, knees forward, heels up.'],
    ['Reverse Nordic', 'Bodyweight', 'b', 2, 'Kneel tall, lean back from your knees with open hips, come up.'],
    ['Box pistol squat', 'Bodyweight', 'b', 1, 'One leg, sit down to a box and stand up. Lower the box over time.'],
    ['Assisted pistol squat', 'Bodyweight', 'b', 1, 'Hold a post or rings and use as little help as you can.'],
    ['Pistol squat', 'Bodyweight', 'b', 3, 'One leg, all the way down, the other leg straight in front.'],
    ['Shrimp squat', 'Bodyweight', 'b', 3, 'Hold one foot behind you and touch that knee to the floor.'],
    ['Dragon pistol squat', 'Bodyweight', 'b', 3, 'The free leg goes behind and across you, never touching.'],
  ]),
  ...group('Hamstrings', [
    ['Deadlift', 'Barbell', 'w', 2, 'Bar over mid-foot, flat back, push the floor away, stand tall.'],
    ['Romanian deadlift', 'Barbell', 'w', 2, 'Soft knees, hips back, bar close, stop when your hips stop.'],
    ['Dumbbell Romanian deadlift', 'Dumbbell', 'w', 1, 'The same with weights at your sides.'],
    ['Single-leg Romanian deadlift', 'Dumbbell', 'w', 2, 'Hips level, back leg long, weight in the opposite hand.'],
    ['Good morning', 'Barbell', 'w', 2, 'Bar on your back, push your hips back, flat back. Light.'],
    ['Leg curl', 'Machine', 'w', 1, 'Hips down, curl all the way, slow back.'],
    ['Seated leg curl', 'Machine', 'w', 1, 'Pad tight over your thighs, full range.'],
    ['Jefferson curl', 'Dumbbell', 'w', 3, 'Stand on a box, roll down one bone at a time, roll up. Start very light.'],
    ['Glute-ham raise', 'Machine', 'b', 3, 'Knees on the pad, body straight, lower and curl yourself up.'],
    ['Hamstring walkout', 'Bodyweight', 'b', 1, 'From a bridge, walk your heels out and back.'],
    ['Slider leg curl', 'Bodyweight', 'b', 2, 'Bridge with your heels on sliders or towels, slide out, pull in.'],
    ['Band-assisted Nordic curl', 'Band', 'b', 2, 'Band round your chest from above takes some of your weight.'],
    ['Nordic curl negative', 'Bodyweight', 'b', 2, 'Feet held down, lower in one line for 5 seconds, push up with your hands.'],
    ['Nordic curl', 'Bodyweight', 'b', 3, 'All the way down and up in one line, no hands.'],
  ]),
  ...group('Glutes', [
    ['Hip thrust', 'Barbell', 'w', 1, 'Upper back on a bench, chin down, push your hips to level, squeeze.'],
    ['Single-leg hip thrust', 'Bodyweight', 'b', 2, 'One foot down, hips stay level.'],
    ['Sumo deadlift', 'Barbell', 'w', 2, 'Wide stance, knees out, chest up, push the floor apart.'],
    ['Kettlebell swing', 'Kettlebell', 'w', 2, 'Hinge and snap. The bell floats to chest height.'],
    ['Cable pull-through', 'Cable', 'w', 1, 'Rope between your legs, hips back, stand and squeeze.'],
    ['Cable kickback', 'Cable', 'w', 1, 'Hips still, push your heel back.'],
    ['Hip abduction', 'Machine', 'w', 1, 'Lean forward a little, open, pause.'],
    ['Banded side walk', 'Band', 'b', 1, 'Band above your knees, stay low.'],
  ]),
  ...group('Inner thighs', [
    ['Hip adduction', 'Machine', 'w', 1, 'Squeeze together, slow open.'],
    ['Sumo squat', 'Dumbbell', 'w', 1, 'Wide stance, toes out, weight between your legs.'],
    ['Cossack squat', 'Bodyweight', 'b', 2, 'Wide stance, sit over one leg, the other straight with toes up.'],
    ['Copenhagen plank', 'Bodyweight', 't', 2, 'Side plank with your top leg on a bench, bottom leg free.'],
    ['Horse stance', 'Bodyweight', 't', 2, 'Very wide, thighs level, back upright.'],
    ['Pancake good morning', 'Dumbbell', 'w', 3, 'Sit with your legs wide, flat back, fold and sit up.'],
  ]),
  ...group('Calves', [
    ['Standing calf raise', 'Machine', 'w', 1, 'Full stretch at the bottom, pause at the top.'],
    ['Seated calf raise', 'Machine', 'w', 1, 'Bent knees reach the lower calf.'],
    ['Leg press calf raise', 'Machine', 'w', 1, 'Balls of your feet on the plate, knees almost straight.'],
    ['Single-leg calf raise', 'Bodyweight', 'b', 1, 'On a step, all the way down, all the way up.'],
    ['Tibialis raise', 'Bodyweight', 'b', 1, 'Back to a wall, feet out, lift your toes.'],
  ]),
  ...group('Abs', [
    ['Plank', 'Bodyweight', 't', 1, 'Elbows under your shoulders, glutes tight, ribs down.'],
    ['Side plank', 'Bodyweight', 't', 1, 'Elbow under your shoulder, one straight line.'],
    ['Hollow hold', 'Bodyweight', 't', 1, 'Low back pressed down, arms and legs long and low.'],
    ['Hollow rocks', 'Bodyweight', 'b', 2, 'Rock without changing the hollow shape.'],
    ['Dead bug', 'Bodyweight', 'b', 1, 'Opposite arm and leg, low back stays down.'],
    ['Pallof press', 'Cable', 'w', 1, 'Stand side on, press out, do not let it turn you.'],
    ['Cable crunch', 'Cable', 'w', 1, 'Kneel, curl your ribs to your hips.'],
    ['Cable woodchop', 'Cable', 'w', 1, 'Turn from your ribs and hips, arms long.'],
    ['Decline sit-up', 'Bodyweight', 'b', 1, 'Curl up, slow down.'],
    ['V-up', 'Bodyweight', 'b', 2, 'Hands and feet meet over your hips.'],
    ['Bicycle crunch', 'Bodyweight', 'b', 1, 'Shoulder toward the opposite knee, slowly.'],
    ['Russian twist', 'Dumbbell', 'w', 1, 'Lean back, turn your ribs, not only your arms.'],
    ['Suitcase carry', 'Dumbbell', 'w', 1, 'One heavy weight, do not lean. Count your steps as reps.'],
    ['Ab wheel', 'Ab wheel', 'b', 2, 'From your knees, hips tucked, roll out as far as your back stays flat.'],
    ['Standing ab wheel', 'Ab wheel', 'b', 3, 'From your feet. Start toward a wall to limit how far you roll.'],
    ['Hanging knee raise', 'Bodyweight', 'b', 1, 'Curl your hips up, not only your knees.'],
    ['Hanging leg raise', 'Bodyweight', 'b', 2, 'Straight legs to level or higher, no swing.'],
    ['Toes to bar', 'Bodyweight', 'b', 3, 'Straight legs all the way to the bar.'],
    ['Windshield wipers', 'Bodyweight', 'b', 3, 'Legs up at the bar, turn them from side to side.'],
    ['Lying leg raise', 'Bodyweight', 'b', 1, 'Low back down, legs to vertical and back.'],
    ['Tuck dragon flag', 'Bodyweight', 'b', 2, 'Hold a bench behind your head, lift onto your shoulders, knees tucked, lower slowly.'],
    ['Dragon flag negative', 'Bodyweight', 'b', 3, 'From the top, lower your straight body for 5 seconds.'],
    ['Dragon flag', 'Bodyweight', 'b', 3, 'Down and up in one straight line on your shoulders.'],
    ['Tuck L-sit', 'Bodyweight', 't', 1, 'Hands on bars or blocks, straight arms, knees up.'],
    ['One-leg L-sit', 'Bodyweight', 't', 2, 'One leg straight, one tucked. Both sides.'],
    ['L-sit', 'Bodyweight', 't', 2, 'Straight arms, straight legs level, shoulders down.'],
    ['Straddle L-sit', 'Bodyweight', 't', 3, 'Hands between your wide legs, hips and heels up.'],
    ['V-sit', 'Bodyweight', 't', 3, 'Legs together and high, hips forward past your hands.'],
    ['Manna', 'Bodyweight', 't', 3, 'Hips up to shoulder height behind you, legs level overhead. Years of work.'],
    ['Star side plank', 'Bodyweight', 't', 2, 'A side plank with your top arm and leg lifted.'],
    ['Tuck human flag', 'Bodyweight', 't', 3, 'Bottom arm pushes, top arm pulls, knees tucked.'],
    ['Straddle human flag', 'Bodyweight', 't', 3, 'Legs wide, body level.'],
    ['Human flag', 'Bodyweight', 't', 3, 'Legs together, level, both arms straight.'],
  ]),
  ...group('Lower back', [
    ['Back extension', 'Bodyweight', 'b', 1, 'Hinge at your hips, come up to level, squeeze.'],
    ['Reverse hyperextension', 'Machine', 'b', 1, 'Hold the bench, lift your legs behind you.'],
    ['Superman hold', 'Bodyweight', 't', 1, 'Face down, lift your arms, chest and legs.'],
  ]),
  ...group('Full body', [
    ['Power clean', 'Barbell', 'w', 3, 'Pull close, jump the bar up, catch it on your shoulders.'],
    ['Hang clean', 'Barbell', 'w', 3, 'The same from above your knees.'],
    ['Clean and press', 'Barbell', 'w', 3, 'Floor to shoulders, shoulders to overhead.'],
    ['Power snatch', 'Barbell', 'w', 3, 'Wide grip, floor to overhead in one move.'],
    ['Thruster', 'Barbell', 'w', 2, 'Front squat straight into a press.'],
    ['Kettlebell clean', 'Kettlebell', 'w', 2, 'Keep it close and let it roll softly onto your forearm.'],
    ['Kettlebell snatch', 'Kettlebell', 'w', 3, 'One swing to overhead, punch through at the top.'],
    ['Turkish get-up', 'Kettlebell', 'w', 3, 'From lying to standing with the bell overhead. Eyes on it.'],
    ['Renegade row', 'Dumbbell', 'w', 2, 'Push-up position on two weights, row one, hips still.'],
    ['Medicine-ball slam', 'Medicine ball', 'w', 1, 'Reach tall, throw it down with your whole body.'],
    ['Wall ball', 'Medicine ball', 'w', 1, 'Squat, throw to a high target, catch, repeat.'],
    ['Sled push', 'Sled', 'w', 1, 'Lean in, straight arms, drive. Count your steps as reps.'],
    ['Burpee', 'Bodyweight', 'b', 1, 'Down to the floor, up, jump.'],
    ['Bear crawl', 'Bodyweight', 't', 1, 'Knees just off the floor, opposite hand and foot.'],
    ['Battle ropes', 'Ropes', 't', 1, 'Fast waves, knees soft, back flat.'],
  ]),
  ...group('Mobility', [
    ['German hang', 'Rings', 't', 2, 'Hang with your arms behind you. Toes on the floor until it feels easy.'],
    ['Skin the cat', 'Rings', 'b', 2, 'From a hang, roll back between your arms and return, slowly.'],
    ['Deep squat', 'Bodyweight', 't', 1, 'Sit low, heels down, and stay there.'],
    ['Seated pike', 'Bodyweight', 't', 1, 'Straight legs, chest toward your thighs.'],
    ['Pancake', 'Bodyweight', 't', 2, 'Legs wide, hips tipped forward, chest toward the floor.'],
    ['Front split', 'Bodyweight', 't', 3, 'Hips square, both legs working. Note which side.'],
    ['Middle split', 'Bodyweight', 't', 3, 'Hips in line with your feet, hands down in front.'],
    ['Shoulder bridge', 'Bodyweight', 't', 1, 'Shoulders and feet down, hips high, arms under you.'],
    ['Raised bridge', 'Bodyweight', 't', 2, 'Hands on a bench or step, push your chest over them.'],
    ['Bridge', 'Bodyweight', 't', 2, 'Hands by your ears, straight arms, chest past your wrists.'],
    ['Wall bridge walk', 'Bodyweight', 'b', 3, 'Walk your hands down a wall into a bridge, and back up.'],
    ['Stand-to-stand bridge', 'Bodyweight', 'b', 3, 'Lean back from standing into a bridge, and stand up again.'],
  ]),
  // Activities, logged by time. MET values from the Compendium of Physical Activities, moderate effort.
  ...([
    ['Yoga', '', 2.5, 'Any style. Log how long.'],
    ['Stretching', '', 2.3, 'A stretching or mobility session.'],
    ['Pilates', '', 3.0, 'Mat or machine. Log how long.'],
    ['Interval training', '', 8.0, 'Hard and easy in turns.'],
    ['Jump rope', '', 11.8, 'Log how long, breaks included.'],
    ['Boxing', '', 5.5, 'Bag or pads.'],
    ['Climbing', '', 5.8, 'Bouldering or on a rope.'],
    ['Basketball', '', 6.5, 'A game or shooting around.'],
    ['Soccer', '', 7.0, 'A casual game.'],
    ['Tennis', '', 7.3, 'Singles or doubles.'],
    ['Dancing', '', 7.3, 'Class or not.'],
    ['Rucking', '', 7.0, 'A walk with a loaded backpack.', true],
  ] as [string, string, number, string, boolean?][]).map(([name, equipment, met, how, hasDistance = false]): LibraryExercise => ({ id: slug(name), name, muscleGroup: 'Cardio', equipment, kind: 'activity', level: 1, how, hasDistance, met })),
];

/** One step of a path: an exercise, and what to reach before the next. */
export type Step = [name: string, goal: string];
export interface Path {
  id: string;
  name: string;
  about: string;
  steps: Step[];
}

/** From what most people can do to the full skill, easiest first. The goals are common coaching marks. */
export const PATHS: Path[] = [
  { id: 'push-up', name: 'One-arm push-up', about: 'Pushing strength with nothing but the floor.', steps: [['Wall push-up', '3 × 15'], ['Incline push-up', '3 × 12'], ['Push-up', '3 × 12'], ['Diamond push-up', '3 × 10'], ['Archer push-up', '3 × 8 a side'], ['Raised one-arm push-up', '3 × 6 a side'], ['One-arm push-up', '']] },
  { id: 'dip', name: 'Ring dips', about: 'From a bench to strict dips on rings.', steps: [['Bench dip', '3 × 12'], ['Negative dip', '3 × 5, 5 s down'], ['Dip', '3 × 10'], ['Ring support hold', '30 s'], ['Ring dip', '3 × 8'], ['Bulgarian ring dip', '']] },
  { id: 'pull-up', name: 'One-arm pull-up', about: 'Your first pull-up, and everything after it.', steps: [['Dead hang', '45 s'], ['Scapular pull-up', '3 × 10'], ['Band-assisted pull-up', '3 × 8'], ['Negative pull-up', '3 × 5, 5 s down'], ['Pull-up', '3 × 10'], ['L-sit pull-up', '3 × 6'], ['Archer pull-up', '3 × 6 a side'], ['One-arm pull-up negative', '3 × 3 a side'], ['One-arm pull-up', '']] },
  { id: 'muscle-up', name: 'Muscle-up', about: 'Over the bar, then over the rings.', steps: [['Pull-up', '3 × 10'], ['Straight-bar dip', '3 × 10'], ['Chest-to-bar pull-up', '3 × 6'], ['Explosive pull-up', '3 × 5'], ['Negative muscle-up', '3 × 3'], ['Band-assisted muscle-up', '3 × 5'], ['Bar muscle-up', '3 × 3'], ['False-grip hang', '20 s'], ['Ring muscle-up', '']] },
  { id: 'front-lever', name: 'Front lever', about: 'Level under the bar, facing up.', steps: [['Pull-up', '3 × 8'], ['Tuck front lever', '15 s'], ['Tuck front lever row', '3 × 8'], ['Advanced tuck front lever', '15 s'], ['One-leg front lever', '10 s a side'], ['Straddle front lever', '10 s'], ['Front lever', '5 s'], ['Front lever row', '']] },
  { id: 'back-lever', name: 'Back lever', about: 'Level under the bar, facing down. Go slowly with your shoulders and elbows.', steps: [['German hang', '30 s'], ['Skin the cat', '3 × 5'], ['Tuck back lever', '15 s'], ['Advanced tuck back lever', '15 s'], ['Straddle back lever', '10 s'], ['Back lever', '']] },
  { id: 'planche', name: 'Planche', about: 'Your whole body held level on straight arms. The slowest of them all.', steps: [['Planche lean', '30 s'], ['Frog stand', '30 s'], ['Pseudo planche push-up', '3 × 8'], ['Tuck planche', '15 s'], ['Advanced tuck planche', '15 s'], ['Straddle planche', '10 s'], ['Full planche', '']] },
  { id: 'handstand', name: 'Handstand', about: 'A line on your hands, away from the wall.', steps: [['Chest-to-wall handstand', '60 s'], ['Handstand toe pulls', '3 × 8'], ['Handstand', '30 s'], ['Straddle press to handstand', '3 × 3'], ['One-arm handstand', '']] },
  { id: 'handstand-push-up', name: 'Handstand push-up', about: 'The overhead press of calisthenics.', steps: [['Pike push-up', '3 × 10'], ['Raised pike push-up', '3 × 10'], ['Wall handstand push-up negative', '3 × 5, 5 s down'], ['Wall handstand push-up', '3 × 8'], ['Deficit handstand push-up', '3 × 5'], ['Handstand push-up', '3 × 3'], ['90-degree push-up', '']] },
  { id: 'l-sit', name: 'L-sit to manna', about: 'Straight arms, and hips that lift.', steps: [['Tuck L-sit', '30 s'], ['One-leg L-sit', '20 s a side'], ['L-sit', '30 s'], ['Straddle L-sit', '15 s'], ['V-sit', '10 s'], ['Manna', '']] },
  { id: 'dragon-flag', name: 'Dragon flag', about: 'One straight line from your shoulders.', steps: [['Lying leg raise', '3 × 15'], ['Hanging leg raise', '3 × 10'], ['Tuck dragon flag', '3 × 8'], ['Dragon flag negative', '3 × 5'], ['Dragon flag', '']] },
  { id: 'human-flag', name: 'Human flag', about: 'Sideways on a pole.', steps: [['Side plank', '60 s a side'], ['Star side plank', '30 s a side'], ['Tuck human flag', '10 s a side'], ['Straddle human flag', '5 s a side'], ['Human flag', '']] },
  { id: 'pistol', name: 'Pistol squat', about: 'All of you on one leg.', steps: [['Split squat', '3 × 12 a side'], ['Box pistol squat', '3 × 8 a side'], ['Assisted pistol squat', '3 × 8 a side'], ['Pistol squat', '3 × 5 a side'], ['Shrimp squat', '3 × 5 a side'], ['Dragon pistol squat', '']] },
  { id: 'nordic', name: 'Nordic curl', about: 'Hamstrings strong enough to hold your whole body.', steps: [['Hamstring walkout', '3 × 10'], ['Slider leg curl', '3 × 10'], ['Band-assisted Nordic curl', '3 × 8'], ['Nordic curl negative', '3 × 5, 5 s down'], ['Nordic curl', '']] },
  { id: 'bridge', name: 'Bridge', about: 'Open shoulders and a strong, bendy back.', steps: [['Shoulder bridge', '60 s'], ['Raised bridge', '30 s'], ['Bridge', '30 s'], ['Wall bridge walk', '3 × 5'], ['Stand-to-stand bridge', '']] },
];

const key = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
const byId = new Map(LIBRARY.map((e) => [e.id, e]));
const byName = new Map(LIBRARY.map((e) => [key(e.name), e]));

/** The library's entry for an exercise: by its id, or by name for one you had before. */
export const libraryEntry = (e: { id: string; name?: string } | undefined): LibraryExercise | undefined => e && (byId.get(e.id) ?? (e.name ? byName.get(key(e.name)) : undefined));
export const libraryByName = (name: string): LibraryExercise | undefined => byName.get(key(name));

/** The paths an exercise is on, and where. */
export function pathsOf(name: string): { path: Path; at: number }[] {
  const k = key(name);
  return PATHS.flatMap((path) => {
    const at = path.steps.findIndex(([n]) => key(n) === k);
    return at < 0 ? [] : [{ path, at }];
  });
}

/** Names on the paths of real skills, from their second half on, and the holds: training them needs wrists and shoulders ready. */
const SKILL_PATHS = ['muscle-up', 'front-lever', 'back-lever', 'planche', 'handstand', 'handstand-push-up', 'l-sit', 'human-flag'];
const PLAIN = new Set(['pull-up', 'side plank', 'false-grip hang', 'straight-bar dip', 'chest-to-bar pull-up']);
const skills = new Set(PATHS.filter((p) => SKILL_PATHS.includes(p.id)).flatMap((p) => p.steps.map(([n]) => key(n))).filter((n) => !PLAIN.has(n)));
export const isSkill = (name: string) => skills.has(key(name)) || ['elbow lever', 'ice cream maker', 'front lever raise', 'tuck planche push-up'].includes(key(name));

/** Sets and reps (or seconds) to start with when it is added to a workout. */
export function startingTargets(e: { name: string; kind: ExerciseKind; id: string }): { targetSets: number; repMin: number; repMax: number } | undefined {
  const level = libraryEntry(e)?.level ?? 1;
  if (e.kind === 'timed') return level === 3 ? { targetSets: 4, repMin: 5, repMax: 10 } : level === 2 ? { targetSets: 3, repMin: 10, repMax: 20 } : { targetSets: 3, repMin: 30, repMax: 60 };
  if (e.kind === 'bodyweight' && level === 3) return { targetSets: 4, repMin: 3, repMax: 5 };
  if (e.kind === 'bodyweight' && level === 2) return { targetSets: 3, repMin: 5, repMax: 8 };
  return undefined;
}
