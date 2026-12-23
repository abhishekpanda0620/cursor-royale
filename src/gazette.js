// The Scrollford Gazette: a local newspaper, printed in black on grey newsprint.

import { CONFIG } from './rules.js';
import { HEAD, MARIGOLD, PINE, blob, box, shape, text } from './paint.js';

const SERIF = 'Charter, "Bitstream Charter", "Iowan Old Style", Georgia, "Noto Serif", "DejaVu Serif", serif';
const NEWSPRINT = '#e8e7e1';
const BLACK = '#1b1a18';
const GREY = '#5d5a54';
const RED = '#a8231d'; // the one spare ink a local paper can afford

const rule = (g, x, y, w, h = 1) => box(g, x, y, w, h, BLACK);
function doubleRule(g, x, y, w) {
  rule(g, x, y, w, 3);
  rule(g, x, y + 6, w);
}

/** One line of type, made smaller until it fits. Returns the size used. */
function fitted(g, str, x, y, width, size, style = 'bold', colour = BLACK, align = 'left') {
  g.font = `${style} ${size}px ${SERIF}`;
  const used = Math.min(size, (size * width) / g.measureText(str).width);
  text(g, str, x, y, `${style} ${used}px ${SERIF}`, colour, align);
  return used;
}

/** Sets words in a justified column and returns the words that did not fit. */
function column(g, words, x, y, width, lines, size = 15, lead = size * 1.36) {
  g.font = `${size}px ${SERIF}`;
  const space = g.measureText(' ').width;
  const rest = [...words];
  for (let n = 0; n < lines && rest.length; n++) {
    const line = [];
    let used = 0;
    while (rest.length) {
      const w = g.measureText(rest[0]).width;
      if (line.length && used + w + line.length * space > width) break;
      line.push([rest.shift(), w]);
      used += w;
    }
    const even = (width - used) / (line.length - 1);
    const gap = rest.length && line.length > 1 && even < space * 3 ? even : space;
    let at = x;
    for (const [word, w] of line) {
      text(g, word, at, y + n * lead, g.font, BLACK);
      at += w + gap;
    }
  }
  return rest;
}

/** Breaks a headline over lines and returns the y of the line after it. */
function heads(g, lines, x, y, width, size) {
  g.letterSpacing = `${-size * 0.015}px`;
  for (const line of lines) {
    fitted(g, line, x, y, width, size);
    y += size * 1.08;
  }
  g.letterSpacing = '0px';
  return y;
}

function yacht(g) {
  blob(g, 'rgb(255 236 200 / 0.25)', [742, 300, 74]);
  blob(g, '#ffe9bf', [742, 300, 46]);
  blob(g, 'rgb(255 255 255 / 0.22)', [900, 170, 16], [924, 162, 23], [952, 171, 17], [520, 190, 14], [540, 183, 19], [562, 191, 13]);
  blob(g, '#6d6a8c', [120, 440, 130], [360, 450, 140], [640, 470, 140], [930, 460, 130], [1090, 450, 110]);
  blob(g, '#4d5c70', [30, 470, 130], [260, 480, 130], [820, 480, 130], [1040, 480, 120]);
  box(g, 0, 376, 1100, 80, '#3f6457');
  g.translate(456, 0);
  // House, lights on
  box(g, 40, 200, 230, 182, '#d9b79f');
  shape(g, '#b8937f', [220, 200], [270, 200], [270, 382], [220, 382]);
  box(g, 206, 142, 26, 50, '#6b4650');
  shape(g, '#7a3f47', [16, 206], [155, 134], [294, 206]);
  shape(g, '#5f3240', [155, 134], [294, 206], [226, 206]);
  for (const x of [66, 186]) {
    box(g, x - 8, 224, 78, 72, 'rgb(255 214 130 / 0.3)', 10);
    box(g, x, 232, 62, 56, '#fff4dc', 4);
    box(g, x + 5, 237, 24, 46, '#ffcf6e', 2);
    box(g, x + 33, 237, 24, 46, '#ffc354', 2);
  }
  box(g, 128, 298, 54, 84, '#1f5a51', 6);
  box(g, 137, 308, 36, 24, '#ffcf6e', 4);
  blob(g, '#2f5146', [52, 376, 20], [80, 380, 17], [106, 383, 13], [212, 380, 17], [240, 377, 20]);
  shape(g, '#7c8494', [250, 382], [612, 382], [660, 450], [190, 450]);
  // Yacht on its trailer
  shape(g, 'rgb(0 0 0 / 0.28)', [300, 420], [610, 420], [630, 434], [280, 434]);
  blob(g, '#1b222c', [400, 414, 15], [470, 414, 15]);
  blob(g, '#98a3af', [400, 414, 6], [470, 414, 6]);
  shape(g, '#fdf6ee', [284, 322], [628, 306], [564, 408], [336, 408]);
  shape(g, '#d9cdd0', [318, 380], [582, 380], [564, 408], [336, 408]);
  shape(g, '#13a08a', [290, 334], [620, 320], [612, 334], [298, 347]);
  box(g, 372, 262, 146, 58, '#f4e9e2', [18, 12, 0, 0]);
  for (const x of [386, 430, 474]) box(g, x, 274, 34, 24, '#33506e', 7);
  box(g, 520, 152, 6, 162, '#453a45');
  shape(g, MARIGOLD, [528, 154], [596, 178], [528, 202]);
  text(g, 'Consent', 548, 367, `italic 700 20px ${HEAD}`, PINE, 'right');
  g.translate(-456, 0);
}

const DUSK = ['#27406f', '#8c6a94', '#f0a07c', '#ffd8a3'];

/** A photo the way a cheap press prints it: dots of one ink. */
function halftone(g, photo, sky, x, y, w, h) {
  const CELL = 4;
  const small = document.createElement('canvas');
  small.width = Math.ceil(w / CELL);
  small.height = Math.ceil(h / CELL);
  const s = small.getContext('2d', { willReadFrequently: true });
  s.scale(1 / CELL, 1 / CELL);
  s.translate(-x, -y);
  const dusk = s.createLinearGradient(0, y, 0, y + h * 0.8);
  sky.forEach((colour, i) => dusk.addColorStop(i / (sky.length - 1), colour));
  box(s, x, y, w, h, dusk);
  photo(s);
  const { data } = s.getImageData(0, 0, small.width, small.height);
  box(g, x, y, w, h, '#f1f0eb');
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = BLACK;
  g.beginPath();
  for (let row = 0; row < small.height; row++) {
    for (let col = 0; col < small.width; col++) {
      const i = (row * small.width + col) * 4;
      const light = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
      const r = Math.sqrt(Math.max(0, Math.min(1, 1.08 - light * 1.3))) * CELL * 0.66;
      if (r < 0.5) continue;
      const cx = x + (col + (row % 2 ? 0.5 : 0)) * CELL;
      const cy = y + (row + 0.5) * CELL;
      g.moveTo(cx + r, cy);
      g.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  g.fill();
  g.restore();
  small.width = 0; // hand the pixels back at once
  g.lineWidth = 1.5;
  g.strokeStyle = BLACK;
  g.strokeRect(x, y, w, h);
}

const COUNCIL = `The arrow was first noticed at 9.14 on Monday above a button marked Continue, on a screen in
the library on Mill Lane. Staff assumed that somebody would be back for it. By 9.23 a small queue had formed.
“We did not like to touch it,” said the duty librarian, who has worked at the branch for eleven years. “People can
be funny about their things.” The council said that it was aware of the arrow and that no other arrows were thought
to be involved. A spokesman said the machine had been checked in March and was due to be checked again. The arrow
moved shortly before lunch. It has asked for privacy. Residents who left a computer on Mill Lane on Monday are asked
to call at the front desk with proof of address. The library is open from ten until four, and until one on
Saturdays. The reading group will meet upstairs as usual.
Mill Lane has had two similar cases since the new computers arrived in 2022. In the first, an arrow was left over a
crossword for most of an afternoon. In the second, nobody could agree whose turn it was. A report to the libraries
committee in May asked for clearer signs and a second chair. Both were approved. The chair has arrived. Councillor
Joan Pell, who represents the ward, thanked staff for staying calm. “It could have happened anywhere with a
screen,” she said. “I would only ask people to look around before they click.” The committee meets again on the
19th in the small hall. Members of the public may attend and should use the side entrance, because the front doors
are being painted. Written questions must arrive by Friday noon. Last month nobody sent any.`.split(/\s+/);

const BRIEFS = [
  ['Roundabout named', 'best newcomer', 'Judges praised its clear signs and called the planting “ambitious”. It opened in June.'],
  ['Station Road shut', 'until March', 'Gas works will close one lane from Monday. Buses will stop outside the bakery.'],
  ['Pond drained,', 'ducks “fine”', 'The work should take three weeks. The ducks have been told.'],
];

const MOST_READ = [
  'Bin collections move to Thursday',
  'Pigeon elected to council, turnout “crumbs”',
  'Library to close early on the 14th',
  'Man, 61, finishes fence',
];

function masthead(g) {
  box(g, 0, 0, 1600, 120, NEWSPRINT);
  g.letterSpacing = '-0.5px';
  fitted(g, 'Scrollford Gazette', 32, 64, 440, 50);
  g.letterSpacing = '0px';
  rule(g, 32, 78, 440);
  text(g, 'Tuesday 4 November', 32, 98, `15px ${SERIF}`, BLACK);
  text(g, 'No. 41,207', 250, 98, `15px ${SERIF}`, BLACK, 'center');
  text(g, 'Price 90p', 472, 98, `15px ${SERIF}`, BLACK, 'right');

  const b = CONFIG.searchBar;
  box(g, b.x, b.y, b.w, b.h, BLACK);
  box(g, b.x + 3, b.y + 3, b.w - 6, b.h - 6, '#fbfaf6');
  text(g, 'Search 140 years of parking disputes', b.x + 24, b.y + 48, `italic 21px ${SERIF}`, GREY);
  box(g, b.x + b.w - 120, b.y + 3, 117, b.h - 6, BLACK);
  text(g, 'Search', b.x + b.w - 61, b.y + 48, `bold 20px ${SERIF}`, NEWSPRINT, 'center');

  text(g, 'Drizzle, 11°', 1136, 56, `bold 20px ${SERIF}`, BLACK);
  text(g, 'High tide 14.20', 1136, 80, `15px ${SERIF}`, GREY);
  rule(g, 1300, 34, 1, 54);
  ['News', 'Sport', 'Letters'].reduce((x, label, i) => {
    text(g, label, x, 68, `${i ? '' : 'bold '}18px ${SERIF}`, BLACK);
    return x + g.measureText(label).width + 28;
  }, 1332);
  doubleRule(g, 0, 111, 1600);
}

function lead(g) {
  box(g, 0, 120, 1100, 330, NEWSPRINT);
  halftone(g, yacht, DUSK, 500, 140, 568, 276);
  text(g, 'The yacht on Mill Lane, yesterday morning.', 500, 437, `italic 15px ${SERIF}`, GREY);
  text(g, 'LOCAL', 32, 160, `bold 15px ${SERIF}`, RED);
  const y = heads(g, ['Man clicks', '“Accept all”,', 'now owns yacht'], 32, 212, 440, 60);
  const words = 'It arrived overnight on a trailer with a note that read: “Thank you for your preferences.” He had only wanted to see a bus timetable.'.split(' ');
  column(g, words, 32, y - 22, 440, 4, 18, 24);
}

function story(g) {
  box(g, 0, 450, 1100, 430, NEWSPRINT);
  rule(g, 32, 452, 1036, 2);
  const next = heads(g, ['Cursor idle for nine minutes', 'was “just thinking”'], 32, 502, 690, 42);
  text(g, 'By Paige Turner, pointer correspondent', 32, next - 16, `italic 16px ${SERIF}`, GREY);
  const top = next + 18;
  const lines = Math.floor((862 - top) / 20.4) + 1;
  // The first letter stands three lines tall, so those lines start further in.
  text(g, 'T', 30, top + 40, `bold 66px ${SERIF}`, BLACK);
  let rest = column(g, ['he', ...COUNCIL.slice(1)], 82, top, 168, 3);
  rest = column(g, rest, 32, top + 3 * 20.4, 218, lines - 3);
  for (const x of [268, 504]) {
    rule(g, x - 9, top - 12, 1, 862 - top + 12);
    rest = column(g, rest, x, top, 218, lines);
  }

  rule(g, 745, 470, 1, 392);
  BRIEFS.forEach(([one, two, words], i) => {
    const y = 470 + i * 134;
    if (i) rule(g, 768, y - 8, 300);
    heads(g, [one, two], 768, y + 24, 300, 25);
    column(g, words.split(' '), 768, y + 74, 300, 3, 15, 19);
  });
}

/** A crossword with a real pattern, and one answer somebody was sure about. */
function crossword(g, x, y, cell) {
  const rows = ['.....#...', '.#.#.#.#.', '.........', '.#.#.#.#.', '...#.....', '##.#.#.#.', '.........'];
  let number = 0;
  rows.forEach((row, r) => [...row].forEach((c, i) => {
    box(g, x + i * cell, y + r * cell, cell, cell, BLACK);
    if (c === '#') return;
    box(g, x + i * cell + 1, y + r * cell + 1, cell - 2, cell - 2, '#fbfaf6');
    const open = (a, b) => rows[a]?.[b] === '.';
    const across = !open(r, i - 1) && open(r, i + 1);
    const down = !open(r - 1, i) && open(r + 1, i);
    if (across || down) text(g, String(++number), x + i * cell + 3, y + r * cell + 10, `9px ${SERIF}`, BLACK);
  }));
  [...'CRUMB'].forEach((letter, i) => {
    text(g, letter, x + (i + 0.55) * cell, y + cell * 0.84, `italic bold ${cell * 0.62}px ${SERIF}`, '#2a4a8c', 'center');
  });
}

function printer(g, x, y) {
  g.lineWidth = 3;
  g.strokeStyle = BLACK;
  shape(g, '#fbfaf6', [x + 22, y], [x + 88, y], [x + 88, y + 34], [x + 22, y + 34]);
  g.strokeRect(x + 22, y, 66, 34);
  box(g, x, y + 32, 110, 46, BLACK);
  box(g, x + 12, y + 44, 12, 6, NEWSPRINT);
  box(g, x + 18, y + 60, 74, 34, '#fbfaf6');
  g.strokeRect(x + 18, y + 60, 74, 34);
  for (const dy of [70, 78, 86]) rule(g, x + 27, y + dy, dy === 86 ? 30 : 56, 2);
}

function sidebar(g) {
  box(g, 1100, 120, 500, 760, NEWSPRINT);
  rule(g, 1100, 140, 1, 722);
  const x = 1132;
  const w = 436;
  text(g, 'Most read', x, 164, `bold 26px ${SERIF}`, BLACK);
  rule(g, x, 176, w, 3);
  MOST_READ.forEach((title, i) => {
    const y = 206 + i * 40;
    text(g, String(i + 1), x, y, `bold 22px ${SERIF}`, RED);
    fitted(g, title, x + 30, y, w - 30, 19, '');
    rule(g, x, y + 13, w);
  });

  // A box paid for by the column inch
  g.lineWidth = 4;
  g.strokeStyle = BLACK;
  g.strokeRect(x + 2, 376, w - 4, 166);
  g.lineWidth = 1;
  g.strokeRect(x + 8, 382, w - 16, 154);
  text(g, 'PRINTER INK', x + 26, 426, `bold 31px ${SERIF}`, BLACK);
  text(g, 'Hot printers near you need cyan.', x + 26, 456, `16px ${SERIF}`, BLACK);
  text(g, 'All makes. Even that one.', x + 26, 478, `16px ${SERIF}`, BLACK);
  text(g, 'Tonerworld, Unit 6', x + 26, 516, `bold 17px ${SERIF}`, BLACK);
  printer(g, x + 302, 410);

  text(g, 'Crossword', x, 584, `bold 22px ${SERIF}`, BLACK);
  crossword(g, x, 596, 25);
  const cx = x + 246;
  text(g, 'Across', cx, 612, `bold 15px ${SERIF}`, BLACK);
  column(g, '1 Small piece of a biscuit (5)'.split(' '), cx, 632, 190, 2, 15, 19);
  column(g, '6 It moves the page up or down (9)'.split(' '), cx, 656, 190, 2, 15, 19);
  column(g, '8 What a mouse does (5)'.split(' '), cx, 699, 190, 1, 15, 19);
  text(g, 'Down', cx, 732, `bold 15px ${SERIF}`, BLACK);
  column(g, '2 Come undone (7)'.split(' '), cx, 752, 190, 1, 15, 19);

  rule(g, x, 790, w, 2);
  text(g, 'Is this page getting smaller?', x, 818, `bold 19px ${SERIF}`, BLACK);
  text(g, 'Yes 62%', x, 850, `16px ${SERIF}`, BLACK);
  box(g, x + 70, 837, 186, 15, BLACK);
  text(g, 'No 38%', x + 274, 850, `16px ${SERIF}`, BLACK);
  g.lineWidth = 1.5;
  g.strokeRect(x + 338, 838, 96, 13);
}

function footer(g) {
  box(g, 0, 880, 1600, 120, '#d9d7cf');
  doubleRule(g, 0, 880, 1600);
  text(g, 'Scrollford Gazette', 32, 934, `bold 24px ${SERIF}`, BLACK);
  text(g, 'Printed in Scrollford since 1884', 32, 960, `15px ${SERIF}`, GREY);
  let x = 470;
  for (const link of ['Contact', 'Corrections', 'Place a notice', 'Cookies (oat)']) {
    text(g, link, x, 946, `17px ${SERIF}`, BLACK);
    rule(g, x, 951, g.measureText(link).width);
    x += g.measureText(link).width + 34;
  }
  box(g, 1080, 914, 488, 52, BLACK);
  box(g, 1082, 916, 364, 48, '#fbfaf6');
  text(g, 'Email, for one newsletter a week', 1098, 946, `italic 17px ${SERIF}`, GREY);
  text(g, 'Sign up', 1507, 946, `bold 18px ${SERIF}`, NEWSPRINT, 'center');
}

/** Paints the whole paper onto a 1600 x 1000 context. */
export function paintGazette(g) {
  masthead(g);
  lead(g);
  story(g);
  sidebar(g);
  footer(g);
}
