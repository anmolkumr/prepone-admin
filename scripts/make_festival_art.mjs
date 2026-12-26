// Draws the backgrounds (WebP) and animations (Lottie JSON) of the ready-made festival themes into
// public/festivals/. All art is generated here. Run: node scripts/make_festival_art.mjs
// Uses the API repo's copy of sharp: SHARP=/path/to/sharp overrides.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const sharp = createRequire(import.meta.url)(process.env.SHARP || path.resolve(here, '../../exambro-api/node_modules/sharp'));
const out = path.resolve(here, '../public/festivals');
mkdirSync(out, { recursive: true });

const W = 1200; const H = 720;
// The same "random" scatter on every run.
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const many = (n, seed, draw) => { const r = rand(seed); return Array.from({ length: n }, (_, i) => draw(r, i)).join(''); };
const sky = (top, bottom) => `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#FFE08A" stop-opacity="0.95"/><stop offset="1" stop-color="#FFE08A" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#sky)"/>`;
const sparkle = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-12L3-3L12 0L3 3L0 12L-3 3L-12 0L-3-3Z" fill="${c}"/>`;

const diya = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle cy="-34" r="46" fill="url(#glow)"/>
<path d="M0-62C16-40 16-20 0-14C-16-20-16-40 0-62Z" fill="#FFB020"/><path d="M0-46C7-34 7-24 0-20C-7-24-7-34 0-46Z" fill="#FFF3B0"/>
<path d="M-52-10C-44 30 44 30 52-10C22-2-22-2-52-10Z" fill="#B4451F"/><path d="M-52-10C-22-20 22-20 52-10C22-2-22-2-52-10Z" fill="#E2662C"/></g>`;

const art = {
  diwali: sky('#FFDFA3', '#FFF4E0')
    + many(70, 7, (r) => sparkle(r() * W, r() * H * 0.55, 0.3 + r() * 0.8, r() > 0.5 ? '#D97706' : '#EA580C'))
    // A toran of marigolds along the top.
    + many(34, 3, (r, i) => { const x = i * 37; const y = 34 + Math.sin(i / 3) * 16; return `<circle cx="${x}" cy="${y}" r="20" fill="${i % 2 ? '#F59E0B' : '#F97316'}"/><circle cx="${x}" cy="${y}" r="8" fill="#FFD166"/>`; })
    + [640, 750, 1110].map((x, i) => diya(x, 180 - (i % 2) * 22, 1.05)).join('') + diya(120, 400, 1.5) + diya(470, 430, 1.5),
  chhath: sky('#FFB25A', '#FFE7B8')
    + `<circle cx="760" cy="200" r="190" fill="url(#glow)"/><circle cx="760" cy="200" r="100" fill="#F26B1D"/>`
    + `<rect y="250" width="${W}" height="${H - 250}" fill="#E2792F"/>`
    + many(46, 11, (r, i) => `<rect x="${r() * W}" y="${265 + i * 9}" width="${40 + r() * 130}" height="4" rx="2" fill="#FFD9A0" opacity="${0.35 + r() * 0.5}"/>`)
    // Sugarcane stalks and a winnowing basket of offerings.
    + [1040, 1085, 1135].map((x, i) => `<path d="M${x} 560Q${x + 30 + i * 10} 300 ${x + 10 + i * 40} 40" stroke="#4D7C0F" stroke-width="13" fill="none"/><path d="M${x + 10 + i * 40} 40q60-30 110 6M${x + 10 + i * 40} 40q-10 -36 60 -40" stroke="#65A30D" stroke-width="9" fill="none"/>`).join('')
    + `<g transform="translate(1000 470)"><path d="M-130 0H130L95 62H-95Z" fill="#B7791F"/><path d="M-130 0H130" stroke="#7C4A12" stroke-width="12"/>${[-80, -35, 12, 60].map((x, i) => `<circle cx="${x}" cy="-18" r="24" fill="${['#F59E0B', '#DC2626', '#65A30D', '#EA580C'][i]}"/>`).join('')}</g>`
    + diya(820, 540, 1.3) + diya(640, 560, 1.1),
  holi: sky('#FFF1F8', '#F3E8FF')
    + many(26, 5, (r, i) => { const c = ['#EC4899', '#F59E0B', '#22C55E', '#3B82F6', '#8B5CF6'][i % 5]; const x = r() * W; const y = r() * H * 0.62; const s = 24 + r() * 50; return `<g fill="${c}" opacity="0.6"><circle cx="${x}" cy="${y}" r="${s}"/>${many(9, i + 2, (q) => { const a = q() * 6.28; const d = s * (1.1 + q() * 0.8); return `<circle cx="${x + Math.cos(a) * d}" cy="${y + Math.sin(a) * d}" r="${4 + q() * s * 0.2}"/>`; })}</g>`; })
    // A pichkari.
    + `<g transform="translate(930 420) rotate(-28)"><rect x="-150" y="-30" width="240" height="60" rx="14" fill="#2563EB"/><rect x="90" y="-12" width="70" height="24" fill="#F59E0B"/><rect x="-220" y="-10" width="80" height="20" fill="#475569"/><rect x="-236" y="-44" width="22" height="88" rx="8" fill="#EC4899"/></g>`,
  newyear: sky('#DDE3FF', '#F5F3FF')
    + many(110, 13, (r) => `<circle cx="${r() * W}" cy="${r() * H * 0.75}" r="${r() * 2.6}" fill="#6366F1" opacity="0.55"/>`)
    + [[120, 80, '#DB2777'], [610, 90, '#D97706'], [1030, 190, '#059669'], [850, 70, '#2563EB']].map(([x, y, c]) => `<g stroke="${c}" stroke-width="7" stroke-linecap="round">${Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283; const d = i % 2 ? 92 : 128; return `<line x1="${x + Math.cos(a) * 38}" y1="${y + Math.sin(a) * 38}" x2="${x + Math.cos(a) * d}" y2="${y + Math.sin(a) * d}"/>`; }).join('')}</g>`).join(''),
  christmas: sky('#C9E6F5', '#EFF8FD')
    + many(120, 17, (r) => `<circle cx="${r() * W}" cy="${r() * H * 0.8}" r="${1.5 + r() * 5}" fill="#FFFFFF" opacity="${0.7 + r() * 0.3}"/>`)
    + `<path d="M0 520Q300 430 620 515T1200 490V720H0Z" fill="#FFFFFF"/>`
    + [[170, 470, 1], [330, 500, 0.7], [1010, 455, 1.25]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-14" y="0" width="28" height="44" fill="#7C4A12"/><path d="M0-250L70-150H38L104-70H62L130 10H-130L-62-70H-104L-38-150H-70Z" fill="#15803D"/>${sparkle(0, -258, 2.6, '#FBBF24')}${[[-40, -40, '#EF4444'], [34, -92, '#FBBF24'], [-18, -140, '#60A5FA'], [62, -18, '#EF4444'], [8, -55, '#F9A8D4']].map(([a, b, c]) => `<circle cx="${a}" cy="${b}" r="11" fill="${c}"/>`).join('')}</g>`).join(''),
};

// ── More occasions. No deities, Gurus or other religious figures, no scripture and no actual flag:
// the app's text and cards sit over these pictures. The phone crops the sides, so the main motif
// is kept between x 250 and 1000, and above y 450.
const moon = (x, y, r, c, back) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x + r * 0.42}" cy="${y - r * 0.22}" r="${r * 0.86}" fill="${back}"/>`;
const lantern = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-200V-62" stroke="#92702B" stroke-width="5"/><circle r="80" fill="url(#glow)"/><path d="M-30-48H30L42 0L28 52H-28L-42 0Z" fill="${c}"/><path d="M-16-40L-22 0L-14 44M16-40L22 0L14 44" stroke="#FFF3C4" stroke-width="5" fill="none"/><path d="M-30-48L0-72L30-48Z M-28 52H28L18 66H-18Z" fill="#92702B"/></g>`;
const dome = (x, y, w, c) => `<g transform="translate(${x} ${y}) scale(${w / 100})" fill="${c}"><path d="M-50 0C-66-44-20-58 0-90C20-58 66-44 50 0Z"/><rect x="-3" y="-108" width="6" height="22"/><rect x="-54" y="0" width="108" height="130"/></g>`;
const skyline = (c) => [[560, 330, 90], [760, 300, 170], [960, 330, 90]].map(([x, y, w]) => dome(x, y, w, c)).join('') + [465, 655, 865, 1055].map((x) => `<rect x="${x - 12}" y="220" width="24" height="270" fill="${c}"/><circle cx="${x}" cy="214" r="20" fill="${c}"/>`).join('') + `<rect x="420" y="420" width="680" height="80" fill="${c}"/>`;
const flower = (x, y, s, petal, heart) => `<g transform="translate(${x} ${y}) scale(${s})">${Array.from({ length: 8 }, (_, i) => `<ellipse cy="-20" rx="11" ry="22" transform="rotate(${i * 45})" fill="${petal}"/>`).join('')}<circle r="11" fill="${heart}"/></g>`;
const lotus = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})">${[-68, -34, 34, 68, 0].map((a) => `<path d="M0 0C-26-24-24-62 0-84C24-62 26-24 0 0Z" transform="rotate(${a})" fill="${c}" stroke="#FFF" stroke-width="3"/>`).join('')}<path d="M-92 4Q0 40 92 4Q0 18-92 4Z" fill="#4D9A6A"/></g>`;
const kite = (x, y, s, a, c, d) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${a})"><path d="M0-80L60 0L0 80L-60 0Z" fill="${c}"/><path d="M0-80V80M-60 0Q0-46 60 0" stroke="${d}" stroke-width="5" fill="none"/><path d="M0 80q30 40-6 76t12 80" stroke="#64748B" stroke-width="3" fill="none"/></g>`;
const garland = (colours) => many(34, 3, (r, i) => `<circle cx="${i * 37}" cy="${40 + Math.sin(i / 3) * 16}" r="19" fill="${colours[i % colours.length]}"/><circle cx="${i * 37}" cy="${40 + Math.sin(i / 3) * 16}" r="7" fill="#FFE9A8"/>`);
const book = (x, y, w, c) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="38" rx="7" fill="${c}"/><rect x="14" y="8" width="${w - 14}" height="22" fill="#FFFDF5"/></g>`;
const pencil = (x, y, a, c) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-110" y="-15" width="190" height="30" fill="${c}"/><path d="M80-15L122 0L80 15Z" fill="#F4D3A0"/><path d="M108-5L122 0L108 5Z" fill="#334155"/><rect x="-140" y="-15" width="30" height="30" rx="6" fill="#F472B6"/></g>`;

Object.assign(art, {
  eidfitr: sky('#BFEBE0', '#F3FCF8') + moon(650, 120, 78, '#E0A526', '#C8EEE4') + sparkle(752, 78, 2.4, '#E0A526')
    + many(40, 19, (r) => sparkle(r() * W, r() * 330, 0.3 + r() * 0.6, '#0F9D83'))
    + lantern(420, 210, 1.1, '#0F766E') + lantern(535, 150, 0.8, '#D97706') + lantern(1040, 230, 0.95, '#0F766E') + `<g opacity="0.45">${skyline('#0F766E')}</g>`,
  eidadha: sky('#F6D7B0', '#FFF6EA') + moon(650, 120, 80, '#B7791F', '#F7DCB8') + sparkle(755, 76, 2.5, '#B7791F')
    + many(40, 23, (r) => sparkle(r() * W, r() * 330, 0.3 + r() * 0.6, '#9A3412'))
    + lantern(430, 200, 1.05, '#9A3412') + lantern(1045, 215, 1, '#166534') + `<g opacity="0.4">${skyline('#7C2D12')}</g>`,
  gurpurab: sky('#FFC978', '#FFF3DC') + `<circle cx="760" cy="230" r="230" fill="url(#glow)"/>`
    + `<rect x="540" y="300" width="440" height="110" fill="#C8901A"/>` + dome(760, 230, 160, '#D9A01E') + [590, 930].map((x) => dome(x, 285, 70, '#D9A01E')).join('')
    + [580, 640, 700, 820, 880, 940].map((x) => `<path d="M${x - 16} 410V360q16-30 32 0V410Z" fill="#7C4A12"/>`).join('')
    + `<rect y="410" width="${W}" height="310" fill="#3B82C4" opacity="0.75"/>` + many(36, 29, (r, i) => `<rect x="${r() * W}" y="${420 + i * 8}" width="${40 + r() * 120}" height="4" rx="2" fill="#FFE2A8" opacity="${0.4 + r() * 0.5}"/>`)
    + diya(440, 470, 1.1) + diya(1040, 465, 1) + diya(610, 540, 0.9),
  independence: sky('#FFD7A3', '#EAF7E4')
    + `<g fill="#B4533A" opacity="0.8"><path d="M330 500V350H900V500Z"/>${many(23, 2, (r, i) => `<rect x="${334 + i * 25}" y="332" width="14" height="20"/>`)}${[370, 560, 670, 860].map((x) => dome(x, 330, 56, '#B4533A')).join('')}<path d="M585 500V390q30-60 60 0V500Z" fill="#FFF3E0"/></g>`
    + kite(800, 180, 1.15, 14, '#EA7317', '#FFF') + kite(520, 140, 0.8, -18, '#15803D', '#FFF') + kite(990, 250, 0.75, -8, '#FFFFFF', '#1D4ED8') + kite(380, 240, 0.6, 24, '#EA7317', '#FFF'),
  republic: sky('#D5E8FB', '#FFF8EE')
    + [['#EA7317', 70], ['#FFFFFF', 108], ['#15803D', 146]].map(([c, y]) => `<path d="M160 ${y + 170}Q520 ${y - 40} 1100 ${y + 10}" stroke="${c}" stroke-width="24" stroke-linecap="round" fill="none" opacity="0.9"/>`).join('')
    + [0, 1, 2].map((i) => `<path transform="translate(1105 ${80 + i * 38}) rotate(6)" d="M34 0L-20-9L-34-30H-24L-2-9H-30V9H-2L-24 30H-34L-20 9Z" fill="#334155"/>`).join('')
    // India Gate.
    + `<g fill="#B08455"><path d="M640 520V235H880V520H815V370q0-55-55-55t-55 55V520Z"/><rect x="622" y="205" width="276" height="34"/><rect x="655" y="178" width="210" height="28"/><rect x="700" y="160" width="120" height="20"/></g>`,
  gandhi: sky('#EADFC4', '#FAF6EC')
    + many(60, 31, (r, i) => `<path d="M0 ${i * 12}H${W}" stroke="#C9B48A" stroke-width="1.5" opacity="0.35"/>`)
    // A charkha and a pair of round spectacles.
    + `<g stroke="#6B4A2B" fill="none" stroke-width="9" stroke-linecap="round"><circle cx="790" cy="260" r="140"/><circle cx="790" cy="260" r="16"/>${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283; return `<path d="M790 260L${790 + Math.cos(a) * 140} ${260 + Math.sin(a) * 140}"/>`; }).join('')}<circle cx="560" cy="370" r="44"/><path d="M790 260L560 326M560 414L790 260M470 430H960M520 430L500 470M920 430L940 470"/></g>`
    + `<g stroke="#57534E" fill="none" stroke-width="7"><circle cx="420" cy="180" r="44"/><circle cx="530" cy="180" r="44"/><path d="M464 172q11-14 22 0M376 172L330 150M574 172L620 150"/></g>`,
  saraswati: sky('#FFE666', '#FFFBE6') + garland(['#F5B301', '#FDE047'])
    + many(45, 37, (r) => flower(r() * W, 90 + r() * 330, 0.25 + r() * 0.3, '#EAB308', '#854D0E'))
    // A veena over a stack of books.
    + `<g transform="translate(770 260) rotate(-24)"><rect x="-260" y="-16" width="420" height="32" rx="10" fill="#92400E"/><circle cx="170" cy="0" r="88" fill="#B45309"/><circle cx="170" cy="0" r="54" fill="#D97706"/><circle cx="-210" cy="34" r="50" fill="#B45309"/><path d="M-270-7H200M-270 0H200M-270 7H200" stroke="#FEF3C7" stroke-width="2.5"/>${[-250, -215].map((x) => `<path d="M${x}-16V-48" stroke="#78350F" stroke-width="9"/>`).join('')}</g>`
    + book(390, 430, 220, '#1D4ED8') + book(408, 392, 190, '#BE123C') + lotus(1000, 450, 1, '#FFFFFF'),
  exams: sky('#DCEBFF', '#F8FBFF') + many(20, 41, (r, i) => `<path d="M0 ${60 + i * 34}H${W}" stroke="#93C5FD" stroke-width="2" opacity="0.4"/>`)
    + book(640, 350, 270, '#2563EB') + book(668, 312, 230, '#0F766E') + book(652, 274, 250, '#7C3AED') + pencil(520, 200, -34, '#F59E0B') + pencil(980, 180, 56, '#10B981')
    + `<g transform="translate(775 175)"><circle r="72" fill="#FFFFFF" stroke="#1D4ED8" stroke-width="10"/><path d="M0-48V0L32 20" stroke="#1D4ED8" stroke-width="9" stroke-linecap="round" fill="none"/></g>`,
  result: sky('#FFF0C2', '#FFFBEF') + `<circle cx="760" cy="260" r="260" fill="url(#glow)"/>`
    + many(80, 43, (r, i) => `<rect x="${r() * W}" y="${r() * 420}" width="14" height="24" rx="3" transform="rotate(${r() * 180} ${r() * W} ${r() * 400})" fill="${['#EC4899', '#3B82F6', '#22C55E', '#F59E0B'][i % 4]}" opacity="0.8"/>`)
    + `<g transform="translate(760 250)" fill="#E0A100"><path d="M-92-105H92V-60C92 20 46 55 0 58C-46 55-92 20-92-60Z"/><path d="M-90-85C-160-90-150 5-70 0M90-85C160-90 150 5 70 0" stroke="#E0A100" stroke-width="18" fill="none"/><rect x="-16" y="55" width="32" height="62"/><rect x="-78" y="115" width="156" height="34" rx="7"/>${sparkle(0, -35, 3.4, '#FFF7D6')}</g>`,
  sankranti: sky('#AEDCF5', '#FFF6DE') + `<circle cx="780" cy="200" r="175" fill="url(#glow)"/><circle cx="780" cy="200" r="78" fill="#F59E0B"/>`
    + kite(520, 170, 1, -16, '#DC2626', '#FDE68A') + kite(940, 140, 0.85, 20, '#2563EB', '#BFDBFE') + kite(390, 300, 0.7, 12, '#16A34A', '#BBF7D0') + kite(1010, 310, 0.65, -22, '#DB2777', '#FBCFE8')
    + `<path d="M0 500Q320 430 640 495T1200 470V720H0Z" fill="#E7B93B"/>`,
  buddha: sky('#CFD8FF', '#FFF7E8') + `<circle cx="770" cy="200" r="200" fill="url(#glow)"/><circle cx="770" cy="200" r="105" fill="#FFF1BD"/>`
    // Bodhi leaves hanging over a lotus pond.
    + many(34, 47, (r) => `<path transform="translate(${260 + r() * 900} ${20 + r() * 110}) rotate(${-40 + r() * 80}) scale(${0.7 + r() * 0.6})" d="M0-10C30-30 46 6 20 28L0 62L-4 34C-42 14-36-32 0-10Z" fill="${r() > 0.5 ? '#4D7C0F' : '#65A30D'}"/>`)
    + lotus(560, 440, 1.1, '#F9A8D4') + lotus(900, 455, 0.85, '#FBCFE8'),
  mahavir: sky('#FFE1C4', '#FFFCF6') + `<circle cx="760" cy="300" r="230" fill="url(#glow)"/><circle cx="760" cy="300" r="120" fill="#FBBF5A"/>`
    + [200, 160].map((r, i) => `<circle cx="760" cy="300" r="${r}" fill="none" stroke="#C2410C" stroke-width="4" stroke-dasharray="4 ${16 + i * 8}" opacity="0.6"/>`).join('')
    + `<rect y="345" width="${W}" height="375" fill="#BFE3EA"/>` + lotus(760, 420, 1.5, '#FFFFFF') + lotus(470, 430, 0.9, '#FDD5DF') + lotus(1010, 435, 0.8, '#FDD5DF'),
  rakhi: sky('#FFD6E2', '#FFF8F2') + many(50, 53, (r) => sparkle(r() * W, r() * 380, 0.3 + r() * 0.7, '#DB2777'))
    + [[770, 220, 1.35, '#DC2626'], [470, 130, 0.8, '#D97706'], [990, 380, 0.7, '#7C3AED']].map(([x, y, s, c]) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-300 30Q-150-40 0 0T300-30" stroke="${c}" stroke-width="12" fill="none"/><path d="M-300 30Q-150-40 0 0T300-30" stroke="#FBBF24" stroke-width="4" stroke-dasharray="14 12" fill="none"/>${flower(0, 0, 2.6, c, '#FBBF24')}${flower(0, 0, 1.4, '#FBBF24', '#FFF7D6')}</g>`).join(''),
  janmashtami: sky('#B9D4FF', '#F2F0FF') + garland(['#F59E0B', '#F97316'])
    // A peacock feather, a flute and a pot of butter.
    + `<g transform="translate(820 240) rotate(24)"><path d="M0 250Q-18 90 0-10" stroke="#3F6212" stroke-width="9" fill="none"/><path d="M0-175C110-120 100 40 0 90C-100 40-110-120 0-175Z" fill="#15803D"/><ellipse cy="-55" rx="55" ry="72" fill="#0EA5A0"/><ellipse cy="-48" rx="36" ry="48" fill="#1D4ED8"/><ellipse cy="-38" rx="18" ry="24" fill="#1E1B4B"/></g>`
    + `<g transform="translate(560 320) rotate(-12)"><rect x="-210" y="-17" width="420" height="34" rx="17" fill="#C88A3A"/>${[-80, -30, 20, 70, 120].map((x) => `<circle cx="${x}" r="8" fill="#5B3410"/>`).join('')}<path d="M-175-17V17M175-17V17" stroke="#B91C1C" stroke-width="12"/></g>`
    + `<g transform="translate(1000 420)"><path d="M-62-30C-90 0-72 72 0 72S90 0 62-30Z" fill="#B4451F"/><ellipse cy="-30" rx="64" ry="14" fill="#7C2D12"/><ellipse cy="-36" rx="46" ry="20" fill="#FFFDF0"/></g>`,
  dussehra: sky('#FFC56B', '#FFF4DF') + garland(['#F59E0B', '#EA580C'])
    + many(30, 59, (r) => sparkle(r() * W, 90 + r() * 300, 0.4 + r() * 0.9, '#B91C1C'))
    // A bow with its arrow drawn.
    + `<g transform="translate(760 260) rotate(-32)" fill="none" stroke-linecap="round"><path d="M-10-210Q190 0-10 210" stroke="#92400E" stroke-width="24"/><path d="M-10-210L-120 0L-10 210" stroke="#57534E" stroke-width="4"/><path d="M-140 0H220" stroke="#B91C1C" stroke-width="12"/><path d="M215-26L275 0L215 26Z" fill="#475569" stroke="none"/><path d="M-150 0L-185-30M-150 0L-185 30M-120 0L-155-30M-120 0L-155 30" stroke="#D97706" stroke-width="8"/></g>`,
  bihar: sky('#FFD9A8', '#FFF8EC') + `<circle cx="760" cy="230" r="200" fill="url(#glow)"/><circle cx="760" cy="230" r="90" fill="#EF6C1F"/>`
    // The Ganga, a boat and a pair of fish as painted in Madhubani.
    + `<rect y="330" width="${W}" height="390" fill="#2F7FB5"/>` + many(30, 61, (r, i) => `<path d="M${r() * W} ${345 + i * 9}q22-12 44 0t44 0" stroke="#CDEBFF" stroke-width="4" fill="none" opacity="0.7"/>`)
    + `<g transform="translate(560 340)"><path d="M-120 0H120L80 40H-80Z" fill="#7C4A12"/><path d="M0 0V-130L80-25H0" fill="#FFF7E6" stroke="#7C4A12" stroke-width="7"/></g>`
    + [[470, 130, 1], [1000, 150, -1]].map(([x, y, f]) => `<g transform="translate(${x} ${y}) scale(${f} 1)"><path d="M-80 0Q0-62 80 0Q0 62-80 0ZM-80 0L-130-36V36Z" fill="#F4A62A" stroke="#7C2D12" stroke-width="7"/><circle cx="42" cy="-10" r="11" fill="#FFF" stroke="#7C2D12" stroke-width="6"/><path d="M-30-30q22 30 0 60M2-38q24 38 0 76" stroke="#B91C1C" stroke-width="6" fill="none"/></g>`).join(''),
  teachers: sky('#D9F2E3', '#F8FFFB')
    + `<rect x="420" y="90" width="600" height="300" rx="14" fill="#1F5C46" stroke="#A16207" stroke-width="18"/><g stroke="#F1F5F9" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.85"><path d="M480 170q40-40 80 0t80 0M480 240H700M480 290H640"/><path d="M860 150l24 50 55 7-40 38 10 55-49-27-49 27 10-55-40-38 55-7z"/></g>`
    + book(330, 440, 220, '#BE123C') + book(346, 402, 190, '#1D4ED8')
    + `<g transform="translate(960 420)"><path d="M0-30C55-62 90 0 55 52C32 82 14 62 0 62S-32 82-55 52C-90 0-55-62 0-30Z" fill="#DC2626"/><path d="M0-30q-2-30 16-44" stroke="#7C4A12" stroke-width="9" fill="none"/><path d="M8-56q34-26 50 0q-26 20-50 0" fill="#16A34A"/></g>`,
});

// ── Animations ───────────────────────────────────────────────────────────────
const LW = 400; const LH = 260; const OP = 90;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat(1);
const still = (k) => ({ a: 0, k });
const ease = { i: { x: 0.6, y: 1 }, o: { x: 0.3, y: 0 } };
const keys = (frames) => ({ a: 1, k: frames.map(([t, s], n) => (n === frames.length - 1 ? { t, s } : { t, s, ...ease })) });
const dot = (ind, { colour, size, from, to, start, end }) => ({
  ddd: 0, ind, ty: 4, nm: `dot ${ind}`, sr: 1, ao: 0, ip: 0, op: OP, st: 0, bm: 0,
  ks: {
    o: keys([[0, [0]], [start, [0]], [start + 4, [100]], [end - 16, [90]], [end, [0]]]),
    r: still(0), p: keys([[start, [...from, 0]], [end, [...to, 0]]]), a: still([0, 0, 0]), s: still([100, 100, 100]),
  },
  shapes: [{ ty: 'gr', nm: 'g', it: [
    { ty: 'el', p: still([0, 0]), s: still([size, size]) },
    { ty: 'fl', c: still(rgb(colour)), o: still(100), r: 1 },
    { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) },
  ] }],
});
const burst = (r, cx, cy, start, colour, n = 18) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 6.283; const d = 55 + r() * 30;
  return { colour, size: 5 + r() * 4, from: [cx, cy], to: [cx + Math.cos(a) * d, cy + Math.sin(a) * d + 14], start, end: start + 42 };
});
const scatter = (r, n, draw) => Array.from({ length: n }, () => draw(r));
const animations = {
  diwali: (r) => [...burst(r, 90, 80, 0, '#FBBF24'), ...burst(r, 300, 60, 18, '#F97316'), ...burst(r, 200, 120, 36, '#FDE68A')],
  chhath: (r) => scatter(r, 48, () => { const x = r() * LW; const start = Math.floor(r() * 40); return { colour: r() > 0.5 ? '#F59E0B' : '#F97316', size: 5 + r() * 7, from: [x, 200 + r() * 50], to: [x + (r() - 0.5) * 40, 30 + r() * 60], start, end: start + 46 }; }),
  holi: (r) => [['#EC4899', 80, 70, 0], ['#F59E0B', 320, 90, 12], ['#22C55E', 190, 60, 24], ['#3B82F6', 120, 150, 34]].flatMap(([c, x, y, s]) => burst(r, x, y, s, c, 16).map((p) => ({ ...p, size: p.size * 2.2 }))),
  newyear: (r) => [...burst(r, 100, 70, 0, '#F472B6', 20), ...burst(r, 290, 90, 14, '#FBBF24', 20), ...burst(r, 190, 55, 28, '#34D399', 20), ...burst(r, 330, 150, 40, '#60A5FA', 20)],
  christmas: (r) => scatter(r, 60, () => { const x = r() * LW; const start = Math.floor(r() * 34); return { colour: r() > 0.5 ? '#60A5FA' : '#93C5FD', size: 4 + r() * 6, from: [x, -12], to: [x + (r() - 0.5) * 70, 150 + r() * 110], start, end: start + 54 }; }),
};

// Exam season and Gandhi Jayanti are left still on purpose.
const rise = (r, colours, n = 40) => scatter(r, n, () => { const x = r() * LW; const start = Math.floor(r() * 40); return { colour: colours[Math.floor(r() * colours.length)], size: 5 + r() * 6, from: [x, 200 + r() * 50], to: [x + (r() - 0.5) * 40, 30 + r() * 70], start, end: start + 46 }; });
const fall = (r, colours, n = 46) => scatter(r, n, () => { const x = r() * LW; const start = Math.floor(r() * 34); return { colour: colours[Math.floor(r() * colours.length)], size: 5 + r() * 6, from: [x, -12], to: [x + (r() - 0.5) * 70, 150 + r() * 110], start, end: start + 54 }; });
const bursts = (r, colours) => colours.flatMap((c, i) => burst(r, [90, 300, 200][i % 3], [80, 70, 120][i % 3], i * 16, c));
Object.assign(animations, {
  eidfitr: (r) => bursts(r, ['#E0A526', '#14B8A6', '#FBBF24']),
  eidadha: (r) => bursts(r, ['#D97706', '#B45309', '#22A06B']),
  gurpurab: (r) => rise(r, ['#F59E0B', '#FBBF24']),
  independence: (r) => fall(r, ['#F97316', '#16A34A', '#94A3B8']),
  republic: (r) => fall(r, ['#F97316', '#16A34A', '#94A3B8']),
  saraswati: (r) => fall(r, ['#EAB308', '#FACC15', '#F59E0B']),
  result: (r) => bursts(r, ['#EC4899', '#3B82F6', '#F59E0B']),
  sankranti: (r) => rise(r, ['#F59E0B', '#DC2626', '#2563EB'], 24),
  buddha: (r) => rise(r, ['#FBBF24', '#F9A8D4'], 28),
  mahavir: (r) => rise(r, ['#FB923C', '#F9A8D4'], 28),
  rakhi: (r) => fall(r, ['#DB2777', '#F59E0B', '#DC2626']),
  janmashtami: (r) => fall(r, ['#1D4ED8', '#0EA5A0', '#F59E0B']),
  dussehra: (r) => bursts(r, ['#DC2626', '#F59E0B', '#EA580C']),
  bihar: (r) => rise(r, ['#F59E0B', '#EF6C1F'], 28),
  teachers: (r) => bursts(r, ['#16A34A', '#F59E0B', '#2563EB']),
});

for (const [name, body] of Object.entries(art)) {
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`)).webp({ quality: 82 }).toFile(path.join(out, `${name}.webp`));
  if (!animations[name]) continue;
  const layers = animations[name](rand(name.length * 97 + 1)).map((d, i) => dot(i + 1, d));
  writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ v: '5.7.0', fr: 30, ip: 0, op: OP, w: LW, h: LH, nm: name, assets: [], layers }));
}
console.log('written', Object.keys(art).join(', '));
