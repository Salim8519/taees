// Interface strings in Arabic (default, Gulf driving terms) and English; more in strings.js.
import { MORE } from './strings.js';

const S = {
  ar: {
    areas: 'المناطق', score: 'نقطة', record: 'الرقم', gate: 'وصلت العَلَم', finish: 'وصلت العقبة!',
    kmh: 'كم/س', gear: 'غيار', slope: 'ميلان', psi: 'ضغط', temp: 'حرارة', boost: 'تيربو',
    gas: 'بنزين', brake: 'فرامل', nitro: 'نيترو', hand: 'هاندبريك', reset: 'رجوع', cam: 'كاميرا', flip: 'عدّل',
    lang: 'EN', airTitle: 'تنسيم التواير',
    airStop: 'وقّف السيارة عشان تغيّر الضغط', stuck: 'غرّزت: نسّم التواير، أو ريوس وقدّام',
    tireHot: 'التواير حارة: الضغط واطي والسرعة عالية', flipped: 'السيارة انقلبت: اضغط عدّل',
    goal: 'الهدف', reached: 'وصلت فوق الطعس! ⏱', best: 'أفضل وقت', next: 'الهدف الجاي', done: 'خلّصت التحديات! كمّل تطعيس 🏜️',
    hot: 'المكينة حارة', m: 'م', garage: 'كراج', thisBuild: 'بهالتجهيزة',
    low4L: 'دبل 4L: قوة للطلعات', low4H: 'رجعت 4H', lowWait: 'خفّف تحت ٥ كم/س عشان يتعشق الدبل',
    swRear: 'قفل ورا', swFront: 'قفل قدام', swBoost: 'تيربو عالي', swBoostLow: 'تيربو واطي', sw4L: '4L', swLights: 'ليت',
    engine: 'مكينة', trans: 'جير', repair: 'صلّح', repaired: 'تم التصليح ✓ بودي ومكينة وجير وكلتش وتواير جديدة',
    'engine-heat-1': 'المكينة حارة: خفّف شوي', 'engine-heat-2': 'المكينة تغلي! القوة نقصت، خفّف الدعسة',
    'engine-heat-3': 'المكينة بتضرب! وقّف وخلها تبرد', 'engine-hurt': 'المكينة تضررت: قوتها نقصت لين تصلّحها',
    'engine-blown': 'المكينة ضربت! السيارة بتمشي بالدفع لين توقف، بعدين اضغط صلّح',
    'trans-heat-1': 'حرارة الجير عالية: يبدّل ببطء', 'trans-heat-2': 'الجير يزحلق! خفّف الدعسة', 'trans-heat-3': 'الجير يحترق! وقّف',
    'trans-hurt': 'الجير تضرر: يفصل لحظة بعد كل تبديل', 'trans-broken': 'الجير خرب: المكينة تدور والسيارة ما تمشي. اضغط صلّح',
    burst: 'انفجر التاير', rim: 'التاير تقطّع، تمشي على الجنط', tyresHot: 'التواير حارة وتزحلق',
    wheel0: 'القدامي اليسار', wheel1: 'القدامي اليمين', wheel2: 'الخلفي اليسار', wheel3: 'الخلفي اليمين',
  },
  en: {
    areas: 'Locations', score: 'pts', record: 'Best', gate: 'Checkpoint', finish: 'Pass reached!',
    kmh: 'km/h', gear: 'gear', slope: 'slope', psi: 'psi', temp: 'temp', boost: 'boost',
    gas: 'GAS', brake: 'BRAKE', nitro: 'NOS', hand: 'HAND', reset: 'Reset', cam: 'Cam', flip: 'Flip',
    lang: 'ع', airTitle: 'Tire pressure',
    airStop: 'Stop the car to change pressure', stuck: 'Stuck: air down, or rock back and forth',
    tireHot: 'Tires overheating: low pressure at high speed', flipped: 'Flipped over: press Flip',
    goal: 'Goal', reached: 'Top of the dune! ⏱', best: 'best', next: 'Next goal', done: 'All goals done! Keep driving 🏜️',
    hot: 'Engine hot', m: 'm', garage: 'Garage', thisBuild: 'this build',
    low4L: 'Low range 4L: power for climbs', low4H: 'Back to 4H', lowWait: 'Slow below 5 km/h to shift range',
    swRear: 'Rear lock', swFront: 'Front lock', swBoost: 'Boost high', swBoostLow: 'Boost low', sw4L: '4L', swLights: 'Lights',
    engine: 'Eng', trans: 'Box', repair: 'Repair', repaired: 'Repaired ✓ fresh body, engine, gearbox and tyres',
    'engine-heat-1': 'Engine hot: ease off a little', 'engine-heat-2': 'Engine boiling! Power is down, ease off',
    'engine-heat-3': 'Engine about to blow! Stop and let it cool', 'engine-hurt': 'Engine damaged: less power until repaired',
    'engine-blown': 'Engine blown! Coast to a stop, then press Repair',
    'trans-heat-1': 'Gearbox hot: slow shifts', 'trans-heat-2': 'Gearbox slipping! Ease off', 'trans-heat-3': 'Gearbox burning! Stop',
    'trans-hurt': 'Gearbox damaged: drops out after each shift', 'trans-broken': 'Gearbox broken: the engine revs, the car will not move. Press Repair',
    burst: 'Tyre burst', rim: 'Tyre shredded, running on the rim', tyresHot: 'Tyres overheating and sliding',
    wheel0: 'front left', wheel1: 'front right', wheel2: 'rear left', wheel3: 'rear right',
  },
};
for (const l of ['ar', 'en']) Object.assign(S[l], MORE[l]);
let lang = 'ar';
export const setLang = (l) => { lang = S[l] ? l : 'ar'; };
export const getLang = () => lang;
export const t = (key) => S[lang][key] ?? key;
export const dir = () => (lang === 'ar' ? 'rtl' : 'ltr');
