// Garage parts that differ on the saloon (src/data/cars/reem.js). Same rules as src/data/parts.js, whose groups fill in
// the rest; at points there are given for the first car and moved to this car's axles by src/sim/build.js.
import { paintGroup } from './paintGroup.js';
const N = (ar, en) => ({ ar, en });
const WHEELS = [[-0.8, -0.35, -1.37], [0.8, -0.35, -1.37], [-0.8, -0.35, 1.48], [0.8, -0.35, 1.48]];
const BAY = [0, 0, -1.6], BOOT = [0, 0, 1.75], NOSE = [0, -0.1, -2.05];

export const REEM_PARTS = {
  turbo: { name: N('تيربو', 'Turbo'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('المكينة أصلاً بدون تيربو', 'The engine is naturally aspirated') },
    { id: 'small', name: N('كت تيربو مع إنتركولر', 'Turbo kit with intercooler'), set: { 'turbo.gain': 0.32, 'turbo.lag': 0.45, 'turbo.spoolStart': 2200, 'turbo.spoolFull': 3600, 'turbo.cooling': 0.7 }, mul: { 'engine.heat': 1.1 }, kg: 32, at: BAY,
      note: N('حوالي +٩٠ حصان، التواير القدام تدور بسرعة', 'About +90 hp, the front tyres spin easily') },
    { id: 'big', name: N('تيربو كبير', 'Big turbo'), set: { 'turbo.gain': 0.62, 'turbo.lag': 0.9, 'turbo.spoolStart': 3000, 'turbo.spoolFull': 4600, 'turbo.cooling': 0.8 }, mul: { 'engine.heat': 1.2 }, kg: 40, at: BAY,
      note: N('قوي فوق ٤٦٠٠، يحمّي الجير والمكينة', 'Strong above 4600 rpm, hard on engine and gearbox') },
  ] },
  nitro: { name: N('نيترو', 'Nitrous'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('بدون نيترو', 'No nitrous') },
    { id: 'std', name: N('دفعة ٥٠ حصان', '50 hp shot'), set: { nitrous: { torque: 65, bottleSeconds: 12, refillPerSecond: 0.25 } }, kg: 11, at: BOOT, note: N('آمنة على مكينة أصلية', 'Safe on a stock engine') },
    { id: 'big', name: N('دفعة ١٠٠ حصان', '100 hp shot'), set: { nitrous: { torque: 130, bottleSeconds: 9, refillPerSecond: 0.2 } }, mul: { 'engine.heat': 1.08 }, kg: 18, at: BOOT, note: N('أقوى، تحمّي وتخلص أسرع', 'Stronger, hotter, shorter') },
  ] },
  intake: { name: N('فلتر وشكمان', 'Intake and exhaust'), options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('هادي', 'Quiet') },
    { id: 'catback', name: N('شكمان رياضي', 'Sport exhaust'), mul: { 'engine.torqueScale': 1.03 }, set: { 'look.exhaust': 1.25 }, kg: -5, at: [0, -0.35, 1.2], note: N('صوت أوضح و+٣٪', 'Clearer sound and +3%') },
    { id: 'sport', name: N('فلتر وهدرز وشكمان', 'Intake, headers, exhaust'), mul: { 'engine.torqueScale': 1.07 }, set: { 'look.exhaust': 1.45 }, kg: -9, at: [0, -0.35, 1.0], note: N('+٧٪ وصوت أقوى', '+7%, louder') },
  ] },
  ecu: { name: N('برمجة المكينة', 'Engine tune'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('حرارة عادية', 'Normal heat') },
    { id: 's1', name: N('مرحلة ١', 'Stage 1'), mul: { 'engine.torqueScale': 1.04, 'engine.heat': 1.05 }, note: N('+٤٪ بس، المكينة بدون تيربو ما تعطي أكثر', 'Only +4%: an engine without a turbo has little more to give') },
    { id: 's2', name: N('مرحلة ٢ (للتيربو)', 'Stage 2 (for the turbo)'), mul: { 'engine.torqueScale': 1.05, 'turbo.gain': 1.25, 'engine.heat': 1.15 }, note: N('يرفع ضغط التيربو ٢٥٪، يحمّي', '+25% boost, runs hotter') },
  ] },
  cooling: { name: N('رديتر', 'Radiator'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('تبريد عادي', 'Normal cooling') },
    { id: 'big', name: N('ألمنيوم سميك', 'Thick aluminium'), mul: { cooling: 1.6 }, kg: 4, at: NOSE, note: N('ضروري مع التيربو', 'A must with the turbo') },
  ] },
  transCooler: { name: N('مبرد الجير', 'Gearbox cooler'), inside: true, options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('الجير يبرد مع الرديتر بس', 'Cooled only through the radiator') },
    { id: 'cooler', name: N('مبرد زيت', 'Oil cooler'), set: { 'trans.cooler': 0.25 }, kg: 4, at: NOSE, note: N('الجير أبرد في الرمل', 'Cooler gearbox in sand') },
  ] },
  lockers: { name: N('الدفرنس الأمامي', 'Front differential'), inside: true, options: [
    { id: 'none', def: true, name: N('مفتوح', 'Open'), note: N('التاير الخفيف يدور بالفاضي', 'A light wheel spins free') },
    { id: 'lsd', name: N('LSD هيليكال', 'Helical LSD'), set: { 'drivetrain.front': 'lsd' }, kg: 3, at: [0, -0.3, -1.37], note: N('يوزّع العزم بروحه بين التايرين. ما يقفل ١٠٠٪، وما في زر', 'Shares torque by itself. Never fully locks, no switch') },
  ] },
  tires: { name: N('نوع التاير', 'Tire type'), options: [
    { id: 'road', def: true, name: N('شارع', 'Road'), note: N('ماسك في الأسفلت، ضعيف في الرمل', 'Grippy on asphalt, weak in sand') },
    { id: 'at', name: N('أول تيرين خفيف', 'Light all-terrain'), set: { 'tire.compound': 'at', 'tire.sandTread': -0.01 }, mul: { 'tire.rollMul': 1.12 }, kg: 8, at: WHEELS, note: N('أحسن شي للسيح والحصى', 'Best for gravel tracks') },
    { id: 'drift', name: N('درفت', 'Drift'), set: { 'tire.compound': 'drift' }, mul: { 'tire.rollMul': 0.95 }, note: N('يزحلق بثبات، بارد ما يمسك', 'Slides evenly, no grip until warm') },
    { id: 'reinforced', name: N('مقوّى', 'Run-flat'), set: { 'tire.compound': 'reinforced' }, mul: { 'tire.rollMul': 1.12, 'wheel.inertia': 1.12 }, kg: 12, at: WHEELS, note: N('صعب ينفجر، أقسى وأثقل', 'Hard to burst, heavier') },
    { id: 'heat', name: N('ضد الحرارة', 'Heat resistant'), set: { 'tire.compound': 'heat' }, kg: 3, at: WHEELS, note: N('يتحمل حر الصيف', 'Takes the summer heat') },
  ] },
  size: { name: N('الجنط والتاير', 'Wheels and tires'), options: [
    { id: 'r17', name: N('جنط ١٧ وتاير عالي', '17 in, tall tire'), set: { 'wheel.rim': 0.229, 'wheel.width': 0.215 }, mul: { 'tire.maxPatch': 1.15, 'wheel.inertia': 0.95 }, kg: -8, at: WHEELS, note: N('مريح ويبسّط أكثر لو نسّمت', 'Comfy, spreads wider when aired down') },
    { id: 'r18', def: true, name: N('جنط ١٨', '18 in'), note: N('أصلي', 'Stock') },
    { id: 'r19', name: N('جنط ١٩ عريض', '19 in wide'), set: { 'wheel.rim': 0.255, 'wheel.width': 0.255 }, mul: { 'tire.maxPatch': 0.82, 'wheel.inertia': 1.12 }, kg: 10, at: WHEELS, drag: 0.01, note: N('ماسك بالأسفلت، يتعب في الرمل', 'Holds on asphalt, poor in sand') },
    { id: 'tall', name: N('جنط ١٧ وتاير أكبر', '17 in, bigger tire'), set: { 'wheel.rim': 0.229, 'wheel.radius': 0.355, 'wheel.width': 0.225 }, mul: { 'tire.maxPatch': 1.2, 'wheel.inertia': 1.15 }, add: { comHeight: 0.02, clearance: 0.02 }, kg: 16, at: WHEELS, drag: 0.01, note: N('+٢ سم عن الأرض', '+2 cm clearance') },
  ] },
  lift: { name: N('ارتفاع السيارة', 'Ride height'), options: [
    { id: 'coil', name: N('كويل أوفر −٤ سم', 'Coilovers −4 cm'), add: { 'suspension.rest': -0.04, 'suspension.travel': -0.05, comHeight: -0.04, 'look.lift': -0.04, clearance: -0.04 }, mul: { 'suspension.spring': 1.45, 'suspension.damper': 1.4 }, kg: 2, at: WHEELS, note: N('ثابتة على الأسفلت، تعلّق في الرمل', 'Planted on asphalt, hangs up in sand') },
    { id: 'low', name: N('نوابض −٢٫٥ سم', 'Springs −2.5 cm'), add: { 'suspension.rest': -0.025, 'suspension.travel': -0.025, comHeight: -0.025, 'look.lift': -0.025, clearance: -0.025 }, mul: { 'suspension.spring': 1.2, 'suspension.damper': 1.12 }, note: N('أوطى وأقسى شوي', 'Lower and a little firmer') },
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('مريحة', 'Comfortable') },
    { id: 'spacer', name: N('سبيسر +٢٫٥ سم', 'Spacers +2.5 cm'), add: { 'suspension.rest': 0.025, comHeight: 0.025, 'look.lift': 0.025, clearance: 0.025 }, kg: 3, at: WHEELS, drag: 0.01, note: N('أعلى للمطبات والسيح', 'Higher for bumps and tracks') },
  ] },
  shocks: { name: N('مساعدات', 'Shocks'), options: [
    { id: 'soft', name: N('ناعمة', 'Comfort'), mul: { 'suspension.damper': 0.75, 'suspension.spring': 0.92 }, note: N('مريحة، تتمايل أكثر', 'Comfy, moves more') },
    { id: 'stock', def: true, name: N('أصلية', 'Stock'), note: N('متوازنة', 'Balanced') },
    { id: 'firm', name: N('رياضية', 'Sport'), mul: { 'suspension.damper': 1.35, 'suspension.spring': 1.1 }, kg: 2, at: WHEELS, note: N('ثابتة، أقسى', 'Steadier, firmer') },
  ] },
  sway: { name: N('عمود التوازن', 'Anti-roll bars'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('ميلان عادي', 'Normal lean') },
    { id: 'thick', name: N('أسمك', 'Thicker'), mul: { 'suspension.antiRoll': 1.7 }, kg: 4, at: WHEELS, note: N('ميلان أقل، بس الأرض الخشنة تهزها', 'Less lean, but rough ground shakes it') },
  ] },
  skid: { name: N('حماية المكينة', 'Engine guard'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('البطن يعلق', 'The belly drags') },
    { id: 'plates', name: N('صفيحة ألمنيوم', 'Aluminium plate'), mul: { skid: 0.55 }, kg: 11, at: [0, -0.5, -1.6], note: N('تزحلق بدل ما تعلق', 'Slides instead of catching') },
  ] },
  paint: paintGroup('white'),
  spoiler: { name: N('سبويلر', 'Spoiler'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('الشكل الأصلي', 'Original look') },
    { id: 'lip', name: N('لِب صغير', 'Lip'), set: { downforce: 0.06 }, kg: 2, at: [0, 0.4, 2.3], drag: 0.005, note: N('شكل، وفرق بسيط', 'Looks, small effect') },
    { id: 'wing', name: N('جناح', 'Wing'), set: { downforce: 0.4 }, kg: 7, at: [0, 0.55, 2.2], drag: 0.05, note: N('يثبّت الخلف فوق ١٠٠ كم/س، يزيد مقاومة الهوا', 'Steadies the rear above 100 km/h, adds drag') },
  ] },
  rack: { name: N('شبك سقف', 'Roof rack'), options: [
    { id: 'none', def: true, name: N('بدون', 'None') },
    { id: 'basket', name: N('شبك', 'Basket'), set: { 'look.basket': true }, kg: 20, at: [0, 0.95, 0.5], drag: 0.1, note: N('يثبّت الحمولة، وزن وهوا فوق', 'Holds the load, adds weight and drag up high') },
  ] },
};
