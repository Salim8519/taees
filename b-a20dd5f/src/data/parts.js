// Garage parts: every tuning choice as plain data. Each option changes the stock spec with
// set (path -> value), mul (path -> factor), add (path -> amount) and kg (weight). look.* fields only
// change how the car looks. src/sim/build.js applies them; the first option marked def is fitted
// at the start (together they give the demo build of D002). kg is weight added to the demo build,
// so the default parts weigh 0; at is where that weight sits (one point or a list sharing it), in metres
// from the stock centre of mass (+x right, +y up, -z forward): it moves the balance and the inertia.
// drag adds frontal drag area (m2). box adds a solid box to the body (bumper, basket) that hits the sand.
// Trade-offs are in note (shown in the garage). Paint is the only part without physics.
// A car may bring its own version of a group, or groups of its own, in `parts` (src/data/cars).
// inside: true = nothing to see on the car (the garage says so). Every other group must change the car's
// look with every option: tests/garageLooks.test.js checks it.
const N = (ar, en) => ({ ar, en });
const WHEELS = [[-0.8, -0.35, -1.37], [0.8, -0.35, -1.37], [-0.8, -0.35, 1.48], [0.8, -0.35, 1.48]];
const BAY = [0, 0, -1.6], CARGO = [0, -0.1, 1.6], ROOF = [0, 1.05, 0.9];

export const PART_SECTIONS = [
  { id: 'engine', name: N('المكينة', 'Engine'), groups: ['turbo', 'nitro', 'intake', 'ecu', 'cam', 'intercooler', 'cooling', 'fans'] },
  { id: 'drive', name: N('الجير والدبل', 'Drivetrain'), groups: ['gears', 'shift', 'converter', 'transType', 'fluid', 'transCooler', 'clutch', 'transfer', 'lockers'] },
  { id: 'tires', name: N('التواير', 'Tires'), groups: ['tires', 'size', 'air'] },
  { id: 'chassis', name: N('التعليق', 'Suspension'), groups: ['lift', 'shocks', 'sway', 'skid'] },
  { id: 'body', name: N('الوزن والشكل', 'Weight and looks'), groups: ['weight', 'paint', 'bumper', 'winch', 'snorkel', 'lights', 'rack', 'bed', 'spoiler'] },
];

export const PART_GROUPS = {
  turbo: { name: N('تيربو', 'Turbo'), options: [
    { id: 'none', name: N('بدون', 'None'), set: { 'turbo.gain': 0 }, kg: -8, at: BAY, note: N('بدون دفعة', 'No boost') },
    { id: 'small', def: true, name: N('صغير', 'Small'), set: { 'turbo.gain': 0.35, 'turbo.lag': 0.35 }, note: N('يشتغل بسرعة', 'Quick to spool') },
    { id: 'big', name: N('كبير', 'Big'), set: { 'turbo.gain': 0.7, 'turbo.lag': 0.9, 'turbo.spoolStart': 2800, 'turbo.spoolFull': 4300 }, mul: { 'engine.heat': 1.08 }, kg: 6, at: BAY, note: N('قوي بس يتأخر ويحمّي', 'Strong, but lags and heats') },
  ] },
  nitro: { name: N('نيترو', 'Nitrous'), options: [
    { id: 'none', name: N('بدون', 'None'), set: { 'nitrous.torque': 0, 'nitrous.bottleSeconds': 0 }, kg: -10, at: CARGO, note: N('بدون نيترو', 'No nitrous') },
    { id: 'std', def: true, name: N('عادي', 'Standard'), note: N('١٢ ثانية', '12 s') },
    { id: 'big', name: N('قنينة كبيرة', 'Big bottle'), set: { 'nitrous.bottleSeconds': 20 }, kg: 8, at: CARGO, note: N('٢٠ ثانية، أثقل', '20 s, heavier') },
    { id: 'strong', name: N('دفعة قوية', 'Strong shot'), set: { 'nitrous.torque': 240, 'nitrous.bottleSeconds': 9 }, note: N('أقوى بس تخلص أسرع', 'Stronger, runs out sooner') },
    { id: 'refill', name: N('تعبئة سريعة', 'Quick refill'), set: { 'nitrous.refillPerSecond': 0.6 }, kg: 2, at: CARGO, note: N('ترجع تتعبى أسرع', 'Refills faster') },
  ] },
  intake: { name: N('فلتر وشكمان', 'Intake and exhaust'), options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('هادي', 'Quiet') },
    { id: 'sport', name: N('رياضي', 'Sport'), mul: { 'engine.torqueScale': 1.06 }, set: { 'look.exhaust': 1.35 }, kg: -4, at: [0, -0.45, 1.2], note: N('قوة أكثر شوي وصوت أقوى', 'A bit more power, louder') },
  ] },
  ecu: { name: N('برمجة المكينة', 'Engine tune'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('حرارة عادية', 'Normal heat') },
    { id: 's1', name: N('مرحلة ١', 'Stage 1'), mul: { 'engine.torqueScale': 1.1, 'engine.heat': 1.15 }, note: N('+١٠٪ قوة، تحمى أسرع', '+10% power, heats faster') },
    { id: 's2', name: N('مرحلة ٢', 'Stage 2'), mul: { 'engine.torqueScale': 1.2, 'engine.heat': 1.2 }, add: { 'engine.redline': 300 }, note: N('+٢٠٪ قوة، تحتاج رديتر', '+20% power, needs a radiator') },
  ] },
  cam: { name: N('عمود الكامات', 'Camshaft'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('عزم متوازن', 'Balanced torque') },
    { id: 'torque', name: N('عزم', 'Torque'), set: { 'engine.cam': [[800, 1], [2200, 1.13], [3400, 1.08], [4600, 0.98], [6500, 0.88]] },
      note: N('سحب مبكر، يضعف فوق', 'Early pull, less top end') },
    { id: 'race', name: N('سباق', 'Race'), set: { 'engine.cam': [[800, 0.90], [2500, 0.88], [3800, 1], [5200, 1.10], [6500, 1.14]] },
      note: N('يحتاج دورات عالية', 'Needs revs to pull') },
  ] },
  intercooler: { name: N('مبرد التيربو', 'Intercooler'), options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('استجابة سريعة', 'Quick response') },
    { id: 'front', name: N('أمامي كبير', 'Large front mount'), set: { 'turbo.cooling': 0.84 },
      add: { 'turbo.lag': 0.09 }, kg: 8, at: [0, -0.1, -2.05],
      note: N('يحافظ على العزم مع الحرارة، يتأخر شوي', 'Less heat soak, slower spool') },
  ] },
  cooling: { name: N('رديتر', 'Radiator'), options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('تبريد عادي', 'Normal cooling') },
    { id: 'big', name: N('كبير', 'Large'), mul: { cooling: 1.6 }, kg: 6, at: [0, 0, -2.1], note: N('تطعيس أطول قبل الحرارة', 'Longer before overheating') },
    { id: 'race', name: N('سباق', 'Race'), mul: { cooling: 2.3 }, kg: 10, at: [0, 0, -2.1], note: N('أبرد شي', 'Coolest') },
  ] },
  fans: { name: N('مراوح الرديتر', 'Radiator fans'), inside: true, options: [
    { id: 'stock', def: true, name: N('مروحة أصلية', 'Stock fan'), note: N('تبرد لما تمشي', 'Cools best when moving') },
    { id: 'electric', name: N('مراوح كهرب', 'Twin electric'), set: { fan: 9 }, add: { 'engine.frictionBase': 4 }, kg: 5, at: [0, 0, -2.0],
      note: N('تبرد وأنت تطعّس على مهل، تاخذ شوي من القوة', 'Cool on slow climbs, cost a little power') },
  ] },
  gears: { name: N('نسبة الدفرنس', 'Final drive'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('متوازن', 'Balanced') },
    { id: 'short', name: N('قصير للطعوس', 'Short (dunes)'), set: { 'gearbox.final': 4.56 }, note: N('تسارع وطلعات أقوى، الجير يتبدل بدري', 'Stronger pull and climbs, shifts sooner') },
    { id: 'long', name: N('طويل للسرعة', 'Long (speed)'), set: { 'gearbox.final': 3.55 }, note: N('مكينة أهدى، بس في الرمل أبطأ وأضعف', 'Calmer engine, but slower and weaker in sand') },
  ] },
  shift: { name: N('برمجة الجير', 'Shift map'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلية', 'Stock'), note: N('تبديل متوازن', 'Balanced shifts') },
    { id: 'dunes', name: N('طعوس', 'Dunes'), set: { 'gearbox.upshiftAt': 0.97, 'gearbox.downshiftAt': 0.52, 'gearbox.shiftTime': 0.21 },
      note: N('يمسك الغيار وينزّل بدري مع الدعسة', 'Holds revs and kicks down earlier') },
    { id: 'tour', name: N('خط', 'Cruise'), set: { 'gearbox.upshiftAt': 0.77, 'gearbox.downshiftAt': 0.32, 'gearbox.shiftTime': 0.4 },
      note: N('يبدّل بدري، سحب أهدأ', 'Early, gentle shifts') },
  ] },
  converter: { name: N('طنجرة الجير', 'Converter'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلية', 'Stock'), note: N('انطلاق عند ٢٢٠٠', '2200 rpm stall') },
    { id: 'high', name: N('٣٢٠٠', '3200 rpm'), set: { 'engine.launch': 3200 }, mul: { 'trans.slipHeat': 1.25 },
      note: N('يبني بوست من البداية، يزيد الحفر وحرارة الجير', 'Earlier boost, more slip and gearbox heat') },
    { id: 'tight', name: N('١٨٠٠ مشدودة', '1800 tight'), set: { 'engine.launch': 1800 }, mul: { 'trans.slipHeat': 0.75 },
      note: N('الجير أبرد، بس الانطلاقة أضعف في الرمل', 'Cooler gearbox, softer launch in sand') },
  ] },
  transType: { name: N('نوع الجير', 'Gearbox'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('يتعب فوق ١٣٠°', 'Suffers above 130°') },
    { id: 'heavy', name: N('شغل ثقيل', 'Heavy duty'), add: { 'trans.limit': 12, 'gearbox.shiftTime': 0.04, 'gearbox.efficiency': -0.01 }, mul: { 'trans.toughness': 1.8 },
      kg: 28, at: [0, -0.35, -0.4], note: N('يتحمل الحرارة والعزم، أثقل وأبطأ تبديل', 'Takes heat and torque, heavier, slower shifts') },
  ] },
  fluid: { name: N('زيت الجير', 'Gearbox fluid'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('عادي', 'Normal') },
    { id: 'synthetic', name: N('صناعي', 'Synthetic'), add: { 'trans.limit': 8 }, mul: { 'trans.lossMul': 0.85 },
      note: N('يتحمل حرارة أكثر، بس لازم يتغير مع الصيانة', 'Takes more heat, changed at each service') },
  ] },
  transCooler: { name: N('مبرد الجير', 'Gearbox cooler'), inside: true, options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('الجير يبرد مع الرديتر بس', 'Cooled only through the radiator') },
    { id: 'cooler', name: N('مبرد زيت', 'Oil cooler'), set: { 'trans.cooler': 0.25 }, kg: 4, at: [0, -0.05, -2.15], drag: 0.005,
      note: N('الجير أبرد في الطلعات', 'Cooler gearbox on climbs') },
    { id: 'fan', name: N('مبرد كبير بمروحة', 'Big cooler and fan'), set: { 'trans.cooler': 0.45 }, add: { 'engine.frictionBase': 2 }, kg: 7, at: [0, -0.05, -2.15], drag: 0.01,
      note: N('أبرد شي حتى وأنت واقف، ياخذ شوي قوة', 'Coolest even when slow, costs a little power') },
  ] },
  // Transfer case (decision D009): what the driver can pick on the drivetrain panel. 2H only where the
  // case really disconnects the front axle; a centre locker only where there is a centre differential.
  transfer: { name: N('علبة الدبل', 'Transfer case'), inside: true, options: [
    { id: 'none', def: true, name: N('دفع رباعي دائم 4H', 'Permanent 4H'), note: N('بدون نسبة ثقيلة (4L)', 'No low range (4L)') },
    { id: 'low', name: N('4H و 4L', '4H and 4L'), set: { 'transfer.low': 2.72 }, kg: 25, at: [0, -0.35, -0.2],
      note: N('دبل ثقيل للطلعات، تعشّقه وأنت واقف على الفاضي', 'Low range for hard climbs, shift stopped in N') },
    { id: 'parttime', name: N('2H و 4H و 4L', '2H, 4H and 4L'), set: { 'transfer.low': 2.72, 'transfer.twoH': true }, kg: 27, at: [0, -0.35, -0.2],
      note: N('دفع خلفي للأسفلت والدرفت، ودبل للرمل', 'Rear drive for tarmac and drifting, 4x4 for sand') },
    { id: 'fulltime', name: N('دائم مع ديفلوك وسطي', 'Full-time with centre lock'), set: { 'transfer.low': 2.48, 'transfer.centre': 'diff', 'drivetrain.centre': 'open' }, kg: 32, at: [0, -0.35, -0.2],
      note: N('يلف بسهولة، اقفل الوسطي في الرمل', 'Turns freely, lock the centre in sand') },
  ] },
  clutch: { name: N('الكلتش (للجير العادي)', 'Clutch (manual box)'), inside: true, options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('ناعم ومتسامح', 'Smooth and forgiving') },
    { id: 'heavy', name: N('شغل ثقيل', 'Heavy duty'), set: { 'clutch.capacity': 1250, 'clutch.curve': 1.3 }, mul: { 'clutch.heat': 0.8 }, kg: 4, at: [0, -0.2, -0.9],
      note: N('يمسك عزم أكثر ويتحمل الحرارة', 'Holds more torque, takes heat') },
    { id: 'race', name: N('سباق', 'Race'), set: { 'clutch.capacity': 1500, 'clutch.curve': 0.9 }, mul: { 'clutch.heat': 1.2 }, kg: -3, at: [0, -0.2, -0.9],
      note: N('يمسك فجأة، صعب على الانطلاقة', 'Grabs suddenly, hard to launch') },
  ] },
  lockers: { name: N('قفل دفرنس', 'Lockers'), options: [
    { id: 'none', name: N('مفتوح', 'Open'), set: { 'drivetrain.rear': 'open' }, kg: -6, at: [0, -0.35, 1.48], note: N('التاير الخفيف يدور بالفاضي', 'A light wheel spins free') },
    { id: 'lsd', name: N('LSD خلفي', 'Rear LSD'), set: { 'drivetrain.rear': 'lsd' }, kg: -2, at: [0, -0.35, 1.48], note: N('يوزّع العزم بروحه، ما يقفل ١٠٠٪ وما في زر', 'Shares torque by itself, never fully locks, no switch') },
    { id: 'rear', def: true, name: N('خلفي', 'Rear'), set: { 'drivetrain.rear': 'locked' }, note: N('يقفل ١٠٠٪ بزر، ثبات في الرمل', 'Full lock on a switch, better in sand') },
    { id: 'both', name: N('خلفي وأمامي', 'Front and rear'), set: { 'drivetrain.rear': 'locked', 'drivetrain.front': 'locked' }, kg: 6, at: [0, -0.35, -1.37], note: N('أقوى شي، يلف أصعب', 'Strongest, turns wider') },
  ] },
  tires: { name: N('نوع التاير', 'Tire type'), options: [
    { id: 'at', def: true, name: N('أول تيرين', 'All-terrain'), note: N('عادي لكل شي', 'Good at everything') },
    { id: 'sand', name: N('رملي', 'Sand'), set: { 'tire.compound': 'sand' }, add: { 'tire.sandTread': 0.06 }, mul: { 'tire.maxPatch': 1.2 }, note: N('يطفو فوق الرمل، يحمى بسرعة', 'Floats on sand, overheats sooner') },
    { id: 'mud', name: N('طين', 'Mud'), set: { 'tire.compound': 'mud' }, add: { 'tire.sandTread': 0.02 }, mul: { 'tire.rollMul': 1.5, 'tire.digMul': 1.4 }, kg: 20, at: WHEELS, note: N('يحفر في الرمل، ثقيل', 'Digs in sand, heavy') },
    { id: 'road', name: N('شارع رياضي', 'Performance road'), set: { 'tire.compound': 'road' }, add: { 'tire.sandTread': -0.07 }, mul: { 'tire.rollMul': 0.85 }, kg: -8, at: WHEELS,
      note: N('ماسك في الأسفلت، ضعيف في الرمل', 'Grippy on asphalt, weak in sand') },
    { id: 'drift', name: N('درفت', 'Drift'), set: { 'tire.compound': 'drift' }, add: { 'tire.sandTread': -0.05 }, mul: { 'tire.rollMul': 0.9 },
      note: N('يزحلق بثبات ويعيش طويل، بارد ما يمسك', 'Slides evenly and lasts, no grip until warm') },
    { id: 'reinforced', name: N('مقوّى', 'Reinforced'), set: { 'tire.compound': 'reinforced' }, mul: { 'tire.rollMul': 1.15, 'wheel.inertia': 1.15 }, kg: 24, at: WHEELS,
      note: N('صعب ينفجر، ثقيل', 'Hard to burst, heavy') },
    { id: 'heat', name: N('ضد الحرارة', 'Heat resistant'), set: { 'tire.compound': 'heat' }, kg: 6, at: WHEELS,
      note: N('يتحمل الحرارة، أقل مسكة شوي', 'Takes heat, a little less grip') },
  ] },
  size: { name: N('مقاس التاير', 'Tire size'), options: [
    { id: 'r31', def: true, name: N('٣١ إنش', '31 in'), note: N('أصلي', 'Stock') },
    { id: 'r33', name: N('٣٣ إنش', '33 in'), set: { 'wheel.radius': 0.43, 'wheel.width': 0.31 }, mul: { 'wheel.inertia': 1.3 }, add: { comHeight: 0.03, clearance: 0.03 }, drag: 0.03, kg: 40, at: WHEELS, note: N('أعلى عن الأرض، أثقل', 'More clearance, heavier') },
    { id: 'wide', name: N('٣١ عريض', '31 wide'), set: { 'wheel.width': 0.34 }, mul: { 'tire.maxPatch': 1.15, 'wheel.inertia': 1.1 }, drag: 0.02, kg: 20, at: WHEELS, note: N('يطفو أكثر، يقاوم أكثر', 'Floats, more drag') },
  ] },
  air: { name: N('منظّم الهوا', 'Air system'), options: [
    { id: 'manual', def: true, name: N('يدوي', 'Manual'), note: N('تغيّر الضغط وأنت واقف', 'Change pressure when stopped') },
    { id: 'onboard', name: N('كمبروسر داخلي', 'Onboard'), set: { 'air.maxKmh': 40 }, kg: 12, at: [0, -0.2, 1.8], note: N('تنسّم وتعبّي وأنت تمشي لين ٤٠', 'Change pressure up to 40 km/h') },
  ] },
  lift: { name: N('رفع', 'Lift'), options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock'), note: N('ثابتة', 'Stable') },
    { id: 'l5', name: N('+٥ سم', '+5 cm'), add: { 'suspension.rest': 0.05, comHeight: 0.05, 'look.lift': 0.05, clearance: 0.05 }, mul: { 'suspension.antiRoll': 0.88 }, drag: 0.04, kg: 15, at: WHEELS, note: N('أعلى عن الرمل، تميل أكثر', 'Higher, leans more') },
    { id: 'l10', name: N('+١٠ سم', '+10 cm'), add: { 'suspension.rest': 0.1, 'suspension.travel': 0.03, comHeight: 0.1, 'look.lift': 0.1, clearance: 0.1 }, mul: { 'suspension.antiRoll': 0.75 }, drag: 0.08, kg: 25, at: WHEELS, note: N('أعلى شي، انتبه للقلبة', 'Highest, watch the rollovers') },
  ] },
  shocks: { name: N('مساعدات', 'Shocks'), options: [
    { id: 'soft', name: N('ناعمة', 'Soft'), mul: { 'suspension.damper': 0.7, 'suspension.spring': 0.9 }, note: N('مريحة، تنط أكثر', 'Comfy, bouncier') },
    { id: 'stock', def: true, name: N('أصلية', 'Stock'), note: N('متوازنة', 'Balanced') },
    { id: 'bypass', name: N('باي باس', 'Bypass'), set: { 'suspension.rebound': 2.45, 'suspension.highSpeed': 0.34, 'suspension.endZone': 1.6 },
      kg: 12, at: WHEELS, note: N('يلين على المطبات ويقسى آخر المشوار', 'Soft on bumps, firm at full stroke') },
    { id: 'firm', name: N('قوية', 'Firm'), mul: { 'suspension.damper': 1.4, 'suspension.spring': 1.15 }, kg: 8, at: WHEELS, note: N('ثابتة في القفزات', 'Steady over jumps') },
  ] },
  skid: { name: N('حماية تحت', 'Skid plates'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('البطن يعلق', 'The belly drags') },
    { id: 'plates', name: N('صفايح', 'Plates'), mul: { skid: 0.35 }, kg: 30, at: [0, -0.5, -0.3], note: N('تزحلق فوق الرمل لو غرّزت', 'Slides over sand when stuck') },
  ] },
  weight: { name: N('تخفيف وزن', 'Weight'), options: [
    { id: 'none', def: true, name: N('كامل', 'Full'), note: N('كل الكراسي', 'All seats') },
    { id: 'light', name: N('شيل الكرسي الخلفي', 'No rear seat'), kg: -60, at: [0, -0.05, 0.9], note: N('−٦٠ كجم', '−60 kg') },
    { id: 'race', name: N('مقاعد خفيفة', 'Light seats'), kg: -110, at: [[0, -0.05, 0.9], [0, -0.05, -0.1]], note: N('−١١٠ كجم', '−110 kg') },
  ] },
  paint: { name: N('الصبغ', 'Paint'), options: [
    { id: 'green', def: true, name: N('أخضر', 'Green'), note: N('الأصلي', 'Original') },
    { id: 'white', name: N('أبيض', 'White'), set: { 'look.paint': 'white' } },
    { id: 'black', name: N('أسود', 'Black'), set: { 'look.paint': 'black' } },
    { id: 'sand', name: N('بيج', 'Beige'), set: { 'look.paint': 'sand' } },
    { id: 'red', name: N('أحمر', 'Red'), set: { 'look.paint': 'red' } },
    { id: 'blue', name: N('أزرق', 'Blue'), set: { 'look.paint': 'blue' } },
    { id: 'gray', name: N('رصاصي', 'Grey'), set: { 'look.paint': 'gray' } },
  ] },
  bumper: { name: N('صدام', 'Bumper'), options: [
    { id: 'stock', def: true, name: N('أصلي', 'Stock') },
    { id: 'steel', name: N('حديد', 'Steel'), set: { 'look.bumper': true }, kg: 45, at: [0, -0.3, -2.45], drag: 0.03,
      box: { half: [0.95, 0.13, 0.13], at: [0, -0.28, -2.46] }, note: N('يصدم الرمل قبل الجسم، وزن قدام', 'Hits the sand first, weight up front') },
  ] },
  winch: { name: N('ونش', 'Winch'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('إذا غرّزت، حظك', 'If you sink, good luck') },
    { id: 'w4', name: N('٤ طن', '4 ton'), set: { 'winch.pull': 40000, 'look.winch': 'w4' }, kg: 38, at: [0, -0.3, -2.45], drag: 0.01, box: { half: [0.32, 0.08, 0.1], at: [0, -0.3, -2.44] }, note: N('يسحبك من الوحل، يثبت في شجرة أو صخرة', 'Pulls you out: holds a tree or a rock') },
    { id: 'w6', name: N('٦ طن', '6 ton'), set: { 'winch.pull': 60000, 'winch.speed': 0.7, 'look.winch': 'w6' }, kg: 56, at: [0, -0.3, -2.45], drag: 0.015, box: { half: [0.32, 0.08, 0.1], at: [0, -0.3, -2.44] }, note: N('أقوى وأبطأ وأثقل', 'Stronger, slower, heavier') },
  ] },
  snorkel: { name: N('سنوركل', 'Snorkel'), options: [
    { id: 'none', def: true, name: N('بدون', 'None'), note: N('الماي فوق الكبوت يطفي المكينة', 'Water over the bonnet drowns the engine') },
    { id: 'pipe', name: N('سنوركل', 'Snorkel'), set: { snorkel: true, 'look.snorkel': true }, kg: 7, at: [0.85, 0.4, -0.9], drag: 0.02, note: N('تعبر الغدير العميق', 'Crosses the deep pools') },
  ] },
  lights: { name: N('أضوية سقف', 'Roof lights'), options: [
    { id: 'none', def: true, name: N('بدون', 'None') },
    { id: 'bar', name: N('ليت بار', 'Light bar'), set: { 'look.lightBar': true }, kg: 6, at: [0, 1.15, -0.4], drag: 0.06, note: N('يزيد مقاومة الهوا', 'Adds air drag') },
  ] },
  rack: { name: N('شبك سقف', 'Roof basket'), options: [
    { id: 'none', def: true, name: N('بدون', 'None') },
    { id: 'basket', name: N('شبك', 'Basket'), set: { 'look.basket': true }, kg: 30, at: ROOF, drag: 0.12,
      box: { half: [0.66, 0.08, 0.8], at: [0, 1.05, 0.9] }, note: N('يثبّت الحمولة واطية فما تميل، بس وزن وهوا أكثر', 'Weight up high and more drag, but it holds the load low and tight') },
  ] },
};

// Paint colours for look.paint (hue, saturation, brightness factor); the model's own paint is green.
export const PAINTS = {
  white: { hue: 0.1, sat: 0.04, val: 3.4 },
  black: { hue: 0.6, sat: 0.08, val: 0.45 },
  sand: { hue: 0.1, sat: 0.3, val: 2.7 },
  red: { hue: 0.0, sat: 0.75, val: 1.6 },
  blue: { hue: 0.6, sat: 0.65, val: 1.4 },
  gray: { hue: 0.58, sat: 0.06, val: 1.9 },
  silver: { hue: 0.58, sat: 0.02, val: 2.9 },
  green: { hue: 0.36, sat: 0.55, val: 1.25 },
};
