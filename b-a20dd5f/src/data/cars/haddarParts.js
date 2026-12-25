// Garage parts that differ on the pickup (src/data/cars/haddar.js). Same rules as src/data/parts.js, whose groups fill in
// the rest; at points there are given for the first car and moved to this car's axles by src/sim/build.js.
import { paintGroup } from './paintGroup.js';
const N = (ar, en) => ({ ar, en });
const WHEELS = [[-0.8, -0.35, -1.37], [0.8, -0.35, -1.37], [-0.8, -0.35, 1.48], [0.8, -0.35, 1.48]];
const BAY = [0, 0.1, -1.5], BED = [0, 0.3, 1.5], NOSE = [0, 0, -2.1], CASE = [0, -0.35, -0.2];

export const HADDAR_PARTS = {
  turbo: { name: N('سوبرتشارجر وتيربو', 'Supercharger and turbos'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('V8 سحب طبيعي', 'Naturally aspirated V8') },
    { id: 'sc', name: N('سوبرتشارجر', 'Supercharger'), set: { 'turbo.gain': 0.38, 'turbo.lag': 0.06, 'turbo.spoolStart': 500, 'turbo.spoolFull': 1900, 'turbo.belt': true, 'turbo.cooling': 0.6 }, add: { 'engine.frictionBase': 8 }, mul: { 'engine.heat': 1.12 }, kg: 58, at: BAY,
      note: N('عزم فوري من تحت بدون تأخير', 'Instant torque from low revs, no lag') },
    { id: 'big', name: N('تيربو مزدوج', 'Twin turbo'), set: { 'turbo.gain': 0.62, 'turbo.lag': 0.6, 'turbo.spoolStart': 2200, 'turbo.spoolFull': 3700, 'turbo.cooling': 0.78 }, mul: { 'engine.heat': 1.16 }, kg: 52, at: BAY,
      note: N('أقوى شي، يتأخر شوي ويحمّي', 'Strongest, some lag, runs hot') },
  ] },
  nitro: { name: N('نيترو', 'Nitrous'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('بدون نيترو', 'No nitrous') },
    { id: 'std', name: N('دفعة ١٠٠ حصان', '100 hp shot'), set: { nitrous: { torque: 150, bottleSeconds: 12, refillPerSecond: 0.25 } }, kg: 14, at: BED, note: N('قنينة في الحوض', 'Bottle in the bed') },
    { id: 'big', name: N('قنينتين ١٥٠ حصان', 'Two bottles, 150 hp'), set: { nitrous: { torque: 215, bottleSeconds: 16, refillPerSecond: 0.25 } }, mul: { 'engine.heat': 1.08 }, kg: 27, at: BED, note: N('أقوى وأطول، تحمّي', 'Stronger and longer, hotter') },
  ] },
  intake: { name: N('فلتر وشكمان', 'Intake and exhaust'), options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('هادي', 'Quiet') },
    { id: 'catback', name: N('شكمان مزدوج', 'Dual exhaust'), mul: { 'engine.torqueScale': 1.035 }, set: { 'look.exhaust': 1.35 }, kg: -8, at: [0, -0.4, 1.0], note: N('هدير V8 أوضح و+٣٪', 'More V8 rumble and +3%') },
    { id: 'sport', name: N('هدرز وشكمان جنبي', 'Headers and side exit'), mul: { 'engine.torqueScale': 1.075 }, set: { 'look.exhaust': 1.6 }, kg: -14, at: [0, -0.4, 0.6], note: N('+٧٪، أعلى صوت', '+7%, loudest') },
  ] },
  ecu: { name: N('برمجة المكينة', 'Engine tune'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('حرارة عادية', 'Normal heat') },
    { id: 's1', name: N('مرحلة ١', 'Stage 1'), mul: { 'engine.torqueScale': 1.05, 'engine.heat': 1.06 }, note: N('+٥٪ مع بترول ٩٨', '+5% on premium fuel') },
    { id: 's2', name: N('مرحلة ٢ (للبوست)', 'Stage 2 (for boost)'), mul: { 'engine.torqueScale': 1.06, 'turbo.gain': 1.22, 'engine.heat': 1.16 }, note: N('يرفع البوست ٢٢٪، تحتاج رديتر', '+22% boost, needs a radiator') },
  ] },
  cooling: { name: N('رديتر', 'Radiator'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('تبريد عادي', 'Normal cooling') },
    { id: 'big', name: N('شغل ثقيل', 'Heavy duty'), mul: { cooling: 1.6 }, kg: 7, at: NOSE, note: N('للجر والتطعيس الطويل', 'For towing and long climbs') },
    { id: 'race', name: N('سباق', 'Race'), mul: { cooling: 2.2 }, kg: 12, at: NOSE, note: N('أبرد شي', 'Coolest') },
  ] },
  transCooler: { name: N('مبرد الجير', 'Gearbox cooler'), inside: true, options: [
    { id: 'none', def: true, name: N('أصلي', 'Stock'), note: N('مبرد صغير مع الرديتر', 'Small one in the radiator') },
    { id: 'cooler', name: N('مبرد الجر', 'Towing cooler'), set: { 'trans.cooler': 0.3 }, kg: 5, at: NOSE, note: N('الجير أبرد في الطلعات', 'Cooler gearbox on climbs') },
    { id: 'fan', name: N('كبير بمروحة', 'Large with fan'), set: { 'trans.cooler': 0.48 }, add: { 'engine.frictionBase': 2 }, kg: 9, at: NOSE, note: N('أبرد شي حتى وأنت واقف', 'Coolest even when slow') },
  ] },
  gears: { name: N('نسبة الدفرنس', 'Axle ratio'), inside: true, options: [
    { id: 'long', name: N('٣٫٢١ خط', '3.21 highway'), set: { 'gearbox.final': 3.21 }, note: N('مكينة أهدى، سحب أضعف في الرمل', 'Calmer engine, weaker in sand') },
    { id: 'stock', def: true, name: N('٣٫٩٢ أصلي', '3.92 stock'), note: N('متوازن للجر والرمل', 'Good for towing and sand') },
    { id: 'short', name: N('٤٫٥٦', '4.56'), set: { 'gearbox.final': 4.56 }, note: N('للتواير ٣٥ و٣٧، سحب أقوى', 'For 35 and 37 in tires, stronger pull') },
  ] },
  transfer: { name: N('علبة الدبل', 'Transfer case'), inside: true, options: [
    { id: 'parttime', def: true, name: N('2H و 4H و 4L', '2H, 4H and 4L'), note: N('أصلي: خلفي للأسفلت ودبل للرمل', 'Factory: rear drive for tarmac, 4x4 for sand') },
    { id: 'fulltime', name: N('دائم مع ديفلوك وسطي', 'Full-time with centre lock'), set: { 'transfer.twoH': false, 'transfer.centre': 'diff', 'drivetrain.centre': 'open' }, kg: 9, at: CASE, note: N('يلف بسهولة بالدبل، اقفل الوسطي في الرمل', 'Turns freely in 4x4, lock the centre in sand') },
  ] },
  lockers: { name: N('قفل الدفرنس', 'Differentials'), options: [
    { id: 'none', name: N('مفتوح', 'Open'), set: { 'drivetrain.rear': 'open' }, kg: -5, at: [0, -0.35, 1.48], note: N('التاير الخفيف يدور بالفاضي', 'A light wheel spins free') },
    { id: 'lsd', name: N('LSD خلفي', 'Rear LSD'), set: { 'drivetrain.rear': 'lsd' }, kg: -1, at: [0, -0.35, 1.48], note: N('يوزّع العزم بروحه، ما يقفل ١٠٠٪ وما في زر', 'Shares torque by itself, never fully locks, no switch') },
    { id: 'rear', def: true, name: N('خلفي كهرب', 'Electric rear'), note: N('أصلي: يقفل ١٠٠٪ بزر، تحت ٣٠ كم/س', 'Factory: full lock on a switch, below 30 km/h') },
    { id: 'both', name: N('هوا أمامي وخلفي', 'Air, front and rear'), set: { 'drivetrain.front': 'locked' }, kg: 14, at: [0, -0.3, -1.0], note: N('مع كمبروسر وزرّين، أقوى شي ويلف أصعب', 'With compressor and two switches: strongest, turns wider') },
  ] },
  size: { name: N('مقاس التاير', 'Tire size'), options: [
    { id: 'r32', def: true, name: N('٣٢ إنش', '32 in'), note: N('أصلي، جنط ١٨', 'Stock, 18 in rims') },
    { id: 'r33', name: N('٣٣ إنش', '33 in'), set: { 'wheel.radius': 0.42, 'wheel.width': 0.3, 'wheel.rim': 0.23 }, mul: { 'wheel.inertia': 1.15 }, add: { comHeight: 0.01, clearance: 0.01 }, drag: 0.02, kg: 20, at: WHEELS, note: N('جنط ١٧، يبسّط أكثر', '17 in rims, spreads wider') },
    { id: 'r35', name: N('٣٥ إنش', '35 in'), set: { 'wheel.radius': 0.445, 'wheel.width': 0.32, 'wheel.rim': 0.23 }, mul: { 'wheel.inertia': 1.45, 'tire.maxPatch': 1.08 }, add: { comHeight: 0.035, clearance: 0.035 }, drag: 0.04, kg: 52, at: WHEELS, note: N('أعلى ويطفو، ركّب معها ٤٫٥٦', 'Higher, floats. Pair with 4.56 gears') },
    { id: 'r37', name: N('٣٧ إنش', '37 in'), set: { 'wheel.radius': 0.47, 'wheel.width': 0.33, 'wheel.rim': 0.23 }, mul: { 'wheel.inertia': 1.8, 'tire.maxPatch': 1.12 }, add: { comHeight: 0.06, clearance: 0.06 }, drag: 0.06, kg: 84, at: WHEELS, note: N('أكبر شي، ثقيلة وتاكل من التسارع', 'Biggest: heavy, blunts the pull') },
  ] },
  paint: paintGroup('red'),
  bumper: { name: N('صدام', 'Bumper'), options: [
    { id: 'stock', def: true, name: N('كروم أصلي', 'Stock chrome') },
    { id: 'steel', name: N('حديد', 'Steel'), set: { 'look.bumper': true }, kg: 62, at: [0, -0.2, -2.55], drag: 0.03, box: { half: [1.0, 0.14, 0.13], at: [0, -0.2, -2.56] }, note: N('يصدم الرمل قبل الجسم، وزن قدام', 'Hits the sand first, weight up front') },
  ] },
  bed: { name: N('الحوض', 'Bed'), options: [
    { id: 'none', def: true, name: N('مكشوف', 'Open') },
    { id: 'cover', name: N('غطا', 'Cover'), kg: 16, at: BED, drag: -0.07, note: N('يقلل مقاومة الهوا', 'Less air drag') },
    { id: 'bar', name: N('رول بار', 'Roll bar'), kg: 28, at: [0, 0.65, 0.6], drag: 0.03, note: N('شكل وحماية خلف الكابينة', 'Protects the cab from behind') },
    { id: 'rack', name: N('شبك رحلات', 'Trip rack'), set: { 'look.bedRack': true }, kg: 45, at: [0, 0.6, 1.4], drag: 0.08, note: N('مع جيب ماي وصندوق عدّة، وزن على الدفع الخلفي', 'With water can and tool box: weight on the rear axle') },
  ] },
};
