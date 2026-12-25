// The paint row for the code-modelled cars: every colour paints the shell, def is the colour it leaves the factory in.
const N = (ar, en) => ({ ar, en });
const COLOURS = [['white', 'أبيض', 'White'], ['silver', 'فضي', 'Silver'], ['gray', 'رصاصي', 'Grey'], ['black', 'أسود', 'Black'], ['sand', 'بيج', 'Beige'],
  ['red', 'عنابي', 'Dark red'], ['blue', 'أزرق', 'Blue'], ['green', 'أخضر', 'Green']];
export const paintGroup = (def) => ({ name: N('الصبغ', 'Paint'),
  options: COLOURS.map(([id, ar, en]) => ({ id, name: N(ar, en), set: { 'look.paint': id }, ...(id === def ? { def: true, note: N('الأصلي', 'Original') } : {}) })) });
