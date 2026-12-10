// Lucky Spin catalog. Rarity: 0 Common,1 Uncommon,2 Rare,3 Epic,4 Legendary,5 Mythic
const W = [40, 28, 17, 9, 4.5, 1.5];
const mk = (rows, keys) => rows.map(r => Object.fromEntries(keys.map((k, i) => [k, r[i]])));
const CAT = [
  mk([ // face: eye color, eye shape(0 round,1 sharp,2 sleepy,3 big,4 star), mark(0 none,1 blush,2 freckles,3 beauty,4 tear,5 star)
    ['وجه لطيف', 'Sweet face', 0, '#6b4a2b', 0, 1], ['عينان هادئتان', 'Calm eyes', 0, '#4a6b8a', 2, 0],
    ['نظرة حادة', 'Sharp gaze', 0, '#5a3d6b', 1, 0], ['وجه بريء', 'Innocent face', 0, '#3a7a5a', 3, 1],
    ['نمش ناعم', 'Soft freckles', 1, '#8a5a2b', 0, 2], ['عينان عنبريتان', 'Amber eyes', 1, '#d9902b', 3, 0],
    ['وجه ساحر', 'Charming face', 1, '#b04a7a', 1, 3], ['عيون الكريستال', 'Crystal eyes', 2, '#4ad2ff', 3, 1],
    ['نظرة غامضة', 'Mysterious gaze', 2, '#7a4ad9', 1, 4], ['عيون الزمرد', 'Emerald eyes', 3, '#1fd48a', 3, 0],
    ['عيون القمر', 'Moon eyes', 4, '#e8e8ff', 4, 5], ['عيون النجوم', 'Cosmic eyes', 5, '#ff6bd6', 4, 5]],
    ['ar', 'en', 'r', 'eye', 'shape', 'mark']),
  mk([ // hair: color, style(0 bob,1 long,2 twin tails,3 ponytail,4 waves,5 short)
    ['بوب بني', 'Brown bob', 0, '#6b4226', 0], ['أسود طويل', 'Long black', 0, '#1e1e2a', 1],
    ['ذيل حصان كستنائي', 'Chestnut ponytail', 0, '#8a4a2a', 3], ['أشقر قصير', 'Short blonde', 0, '#e8c25a', 5],
    ['ضفيرتان ورديتان', 'Pink twin tails', 1, '#ff8ac0', 2], ['موجات فضية', 'Silver waves', 1, '#c9cfe0', 4],
    ['أزرق طويل', 'Long blue', 1, '#4a7aff', 1], ['ذيل أحمر ناري', 'Fiery ponytail', 2, '#ff3b3b', 3],
    ['ضفيرتان بنفسجيتان', 'Violet twin tails', 2, '#a05cff', 2], ['موجات نعناعية', 'Mint waves', 3, '#4de0b0', 4],
    ['ذهبي ملكي', 'Royal gold', 4, '#ffc83a', 1], ['شعر قوس قزح', 'Rainbow hair', 5, 'grad', 2]],
    ['ar', 'en', 'r', 'color', 'style']),
  mk([ // body: build(0 petite,1 slim,2 average,3 tall,4 athletic), outfit color
    ['نحيلة', 'Slim', 0, 1, '#6aa0ff'], ['متوسطة', 'Average', 0, 2, '#ff8a8a'],
    ['صغيرة الحجم', 'Petite', 0, 0, '#ffd36b'], ['رياضية', 'Athletic', 0, 4, '#6bd39a'],
    ['طويلة رشيقة', 'Tall & graceful', 1, 3, '#b07aff'], ['زي مدرسي', 'School uniform', 1, 2, '#2a3a7a'],
    ['قوام أنيق', 'Elegant', 1, 1, '#ff6bb0'], ['محاربة', 'Warrior', 2, 4, '#c0c8d8'],
    ['ساحرة', 'Mage', 2, 2, '#7a3aff'], ['أميرة', 'Princess', 3, 3, '#ff9ad0'],
    ['فارسة ذهبية', 'Golden knight', 4, 4, '#ffc83a'], ['كونية', 'Cosmic', 5, 3, 'grad']],
    ['ar', 'en', 'r', 'build', 'color']),
  mk([ // voice: base Hz, wave, vibrato, rate, pattern (semitones) -- synthesized, original
    ['ناعم هادئ', 'Soft & calm', 0, 260, 'sine', 3, 2.2, [0, 2, 0, -2, 0]], ['نشيط مرح', 'Cheerful', 0, 330, 'triangle', 5, 3.2, [0, 4, 2, 5, 4, 7]],
    ['رزين', 'Serious', 0, 200, 'triangle', 2, 2, [0, -2, 0, -3]], ['لطيف طفولي', 'Cute', 0, 380, 'sine', 6, 3, [0, 5, 3, 7, 5]],
    ['جريء واثق', 'Bold', 1, 230, 'sawtooth', 3, 2.6, [0, 3, 0, 5, 3]], ['حالم', 'Dreamy', 1, 300, 'sine', 7, 1.6, [0, 3, 5, 3, 0]],
    ['غامض هادئ', 'Mysterious', 1, 190, 'triangle', 4, 1.8, [0, -1, -3, -1, 0]], ['صوت بطلة', 'Heroine', 2, 280, 'sawtooth', 4, 3.4, [0, 4, 7, 4, 9, 7]],
    ['مرح شقي', 'Mischievous', 2, 350, 'square', 8, 4, [0, 7, 2, 9, 4, 7]], ['نقي كالكريستال', 'Crystal', 3, 420, 'sine', 6, 2.4, [0, 7, 12, 7, 9]],
    ['صوت ملكي', 'Royal', 4, 240, 'sawtooth', 5, 1.9, [0, 4, 7, 12, 7]], ['صوت سماوي', 'Celestial', 5, 360, 'triangle', 9, 1.5, [0, 7, 12, 16, 12, 19]]],
    ['ar', 'en', 'r', 'base', 'wave', 'vib', 'rate', 'pat']),
];
// weighted rarity first, then a random item of that rarity (computed on the server only)
function pick(slot) {
  let x = Math.random() * W.reduce((a, b) => a + b, 0), r = 0;
  for (; r < 5; r++) if ((x -= W[r]) < 0) break;
  const c = CAT[slot].map((it, i) => [it, i]).filter(([it]) => it.r === r);
  return c[Math.floor(Math.random() * c.length)][1];
}
module.exports = { CAT, W, pick };
