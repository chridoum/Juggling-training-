// Personnage articulé : un seul dessin, trois vues (face, profil, gros plan main)
// plus une vue « deux mains » pour la prière. Chaque fonction renvoie du SVG
// (repère 300 × 300) à partir d'une pose : des angles en degrés.
// Convention des angles : 0 = vers le bas, 90 = vers la droite de l'écran
// (vers l'avant en vue de profil), 180 = vers le haut.

export const KEYS = [
  'bx', 'by', 'buste', 'epaules', 'tete', 'rot', 'dos', 'epX', 'epY', 'rac',
  'bG', 'aG', 'bD', 'aD', 'cG', 'gG', 'cD', 'gD',
  'bP', 'aP', 'bL', 'aL', 'cP', 'gP', 'cL', 'gL', 'incl',
  'poignet', 'doigts', 'aide', 'prono', 'doigt1', 'h', 'inv',
];

const C = {
  peau: '#E2BFA0', peauOmbre: '#C99E7C', peauLoin: '#C99E7C', paume: '#EEC6AA',
  tshirt: '#2F3A45', tshirtLoin: '#252E37', short: '#6B655C', chaussure: '#1C1B19',
  chaussureLoin: '#3A3833', cheveux: '#3A2A20', sol: '#EFEBE3', mur: '#D6D0C4', aide: '#B48766',
};

const R = Math.PI / 180;
const pt = (o, a, l) => [o[0] + Math.sin(a * R) * l, o[1] + Math.cos(a * R) * l];
const r1 = (v) => Math.round(v * 10) / 10;
const P = (o) => r1(o[0]) + ' ' + r1(o[1]);
const M = (...ps) => 'M' + ps.map(P).join('L');
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const line = (d, color, w) => `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const disc = (p, r, color) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r}" fill="${color}"/>`;
const SOL = 262;

// Deux segments dont le bout est fixé (pied au sol, main au mur) : on calcule le genou ou le coude.
function ik(h, t, l1, l2, sgn) {
  const dx = t[0] - h[0], dy = t[1] - h[1];
  const d0 = Math.hypot(dx, dy) || 0.01;
  const d = Math.min(d0, l1 + l2 - 0.5);
  const ux = dx / d0, uy = dy / d0;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { mid: [h[0] + ux * a - sgn * uy * hh, h[1] + uy * a + sgn * ux * hh], end: [h[0] + ux * d, h[1] + uy * d] };
}

// Le pied : posé à plat s'il touche le sol, sinon il suit la cheville.
function pied(knee, ankle, dir) {
  const shin = Math.atan2(ankle[0] - knee[0], ankle[1] - knee[1]) / R;
  if (Math.abs(shin) > 60) return M(lerp(ankle, knee, 0.05), pt(ankle, shin, 12));
  if (ankle[1] > SOL - 14) return M([ankle[0] - 4 * dir, ankle[1] + 3], [ankle[0] + 13 * dir, SOL + 4]);
  return M([ankle[0] - 4 * dir, ankle[1] + 3], [ankle[0] + 13 * dir, ankle[1] + 3]);
}

export function full(p) {
  const o = {};
  KEYS.forEach((k) => { o[k] = (p && p[k]) || 0; });
  return o;
}

// Position dans l'animation : t en ms. Renvoie la pose et l'indice de la pose clé la plus proche.
export function poseAt(ex, t) {
  // « tenue » : on passe une fois de la pose 1 à la pose 2, puis on respire entre les poses suivantes.
  if (ex.tenue && ex.poses.length > 2) {
    const intro = ex.poses[0].d;
    if (t < intro) {
      const u0 = t / intro, u = (1 - Math.cos(Math.PI * u0)) / 2;
      const a = full(ex.poses[0]), b = full(ex.poses[1]), pose = {};
      KEYS.forEach((k) => { pose[k] = a[k] + (b[k] - a[k]) * u; });
      return { pose, index: u < 0.5 ? 0 : 1 };
    }
    const r = poseAt({ poses: ex.poses.slice(1) }, t - intro);
    return { pose: r.pose, index: r.index + 1 };
  }
  const seq = ex.poses;
  const lin = !!ex.lineaire;
  const n = lin ? seq.length - 1 : seq.length;
  if (n <= 1 && !lin) return { pose: full(seq[0]), index: 0 };
  const total = seq.slice(0, n).reduce((a, p) => a + p.d, 0) || 1;
  let tt = ((t % total) + total) % total, i = 0;
  while (i < n - 1 && tt > seq[i].d) { tt -= seq[i].d; i++; }
  const a = full(seq[i]), b = full(seq[(i + 1) % seq.length]);
  let u = seq[i].d ? Math.min(1, tt / seq[i].d) : 0;
  if (!lin) u = (1 - Math.cos(Math.PI * u)) / 2;
  const pose = {};
  KEYS.forEach((k) => { pose[k] = a[k] + (b[k] - a[k]) * u; });
  return { pose, index: u < 0.5 ? i : (i + 1) % n };
}

function face(q, ex) {
  const hip = [150 + q.bx, 168 + q.by];
  const tA = 180 + q.buste;
  const rc = Math.cos(q.rot * R), rs = Math.sin(q.rot * R);
  const top = pt(hip, tA, 62), neckTop = pt(hip, tA, 76);
  const hA = tA + q.tete;
  const head = pt(neckTop, hA, 20);
  const sq = (p) => [top[0] + (p[0] - top[0]) * rc, p[1]];
  const base = pt(hip, tA, 66);
  const shL = sq([...pt(base, tA + 90, 22)].map((v, i) => i ? v + q.epaules : v));
  const shR = sq([...pt(base, tA - 90, 22)].map((v, i) => i ? v + q.epaules : v));
  const uaL = q.buste + q.bG, uaR = q.buste + q.bD;
  const elL0 = pt(shL, uaL, 38), elR0 = pt(shR, uaR, 38);
  const wrL0 = pt(elL0, uaL + q.aG, 34), wrR0 = pt(elR0, uaR + q.aD, 34);
  const hL0 = pt(wrL0, uaL + q.aG, 6), hR0 = pt(wrR0, uaR + q.aD, 6);
  const [elL, elR, wrL, wrR, hL, hR] = [elL0, elR0, wrL0, wrR0, hL0, hR0].map(sq);
  const hpL = [hip[0] - 13, hip[1]], hpR = [hip[0] + 13, hip[1]];
  let knL, knR, ftL, ftR;
  if (ex.ancre) {
    const e = ex.ancre.ecart || 13;
    const a1 = ik(hpL, [150 - e, SOL], 46, 46, 1), a2 = ik(hpR, [150 + e, SOL], 46, 46, -1);
    knL = a1.mid; ftL = a1.end; knR = a2.mid; ftR = a2.end;
  } else {
    knL = pt(hpL, q.cG, 46); knR = pt(hpR, q.cD, 46);
    ftL = pt(knL, q.cG + q.gG, 46); ftR = pt(knR, q.cD + q.gD, 46);
    ftL = [ftL[0], Math.min(ftL[1], SOL)]; ftR = [ftR[0], Math.min(ftR[1], SOL)];
  }
  const thL = lerp(hpL, knL, 0.35), thR = lerp(hpR, knR, 0.35);
  const hairA = pt(head, hA + 90, 18), hairB = pt(head, hA - 90, 18);
  // Qui passe devant : le bras qui croise la poitrine ; sinon celui que la rotation avance.
  let leftFront = q.rot >= 0;
  if (q.bG > 30) leftFront = false;
  if (q.bD < -30) leftFront = true;
  if (ex.devant) leftFront = ex.devant === 'G';
  const arm = (sh, el, wr, h, ua, loin) => line(M(sh, el, wr), loin ? C.peauLoin : C.peau, 11.5) + line(M(sh, sq(pt([sh[0], sh[1]], ua, 14))), loin ? C.tshirtLoin : C.tshirt, 17) + disc(h, 7, loin ? C.peauLoin : C.peau);
  const tourne = Math.abs(q.rot) > 15;
  const armL = arm(shL, elL, wrL, hL, uaL, tourne && !leftFront), armR = arm(shR, elR, wrR, hR, uaR, tourne && leftFront);
  const eyeC = pt(head, hA, -1);
  const ex1 = [eyeC[0] - 6 * rc + rs * 9, eyeC[1]], ex2 = [eyeC[0] + 6 * rc + rs * 9, eyeC[1]];
  const tw = 40 * (0.72 + 0.28 * Math.abs(rc));
  return [
    `<ellipse cx="150" cy="268" rx="96" ry="7" fill="${C.sol}"/>`,
    line(M(hpL, knL, ftL), C.peau, 14), line(M(hpR, knR, ftR), C.peau, 14),
    line(M([ftL[0] - 10, ftL[1] + 3], [ftL[0] + 2, ftL[1] + 3]), C.chaussure, 10),
    line(M([ftR[0] - 2, ftR[1] + 3], [ftR[0] + 10, ftR[1] + 3]), C.chaussure, 10),
    line(M(thL, hpL, hpR, thR), C.short, 20),
    line(M(top, neckTop), C.peauOmbre, 13),
    line(M(pt(hip, tA, 6), top), C.tshirt, r1(tw)),
    leftFront ? armR : armL,
    disc(head, 18, C.peau),
    `<path d="M${P(hairA)}A18 18 0 0 1 ${P(hairB)}Q${P(pt(head, hA, 7))} ${P(hairA)}Z" fill="${C.cheveux}"/>`,
    disc(ex1, 1.9, C.chaussure) + disc(ex2, 1.9, C.chaussure),
    tourne ? line(M([eyeC[0] + rs * 15, eyeC[1] + 2], [eyeC[0] + rs * 18, eyeC[1] + 7]), C.peauOmbre, 2.5) : '',
    leftFront ? armL : armR,
  ].join('');
}

function profil(q, ex) {
  const pd = ex.ancre ? (ex.ancre.pied || 0) : 0;
  const footN = [150 + pd, SOL], footF = [146 + pd, SOL];
  const hip = q.incl ? pt(footN, 180 - q.incl, 91) : [150 + q.bx, 168 + q.by];
  const tA = 180 - (q.incl || q.buste);
  const top = pt(hip, tA, 62), neckTop = pt(hip, tA, 76);
  const hA = tA - q.tete;
  const head = pt(neckTop, hA, 20);
  const sh0 = pt(hip, tA, 64);
  const shN = [sh0[0] + q.epX, sh0[1] + q.epY], shF = [shN[0] - 3, shN[1] - 2];
  const k = 1 - q.rac;
  let elN, wrN, elF, wrF, handN, handF;
  if (ex.mur) {
    const a1 = ik(shN, [ex.mur, 112], 38, 38, 1), a2 = ik(shF, [ex.mur, 116], 38, 38, 1);
    elN = a1.mid; wrN = handN = a1.end; elF = a2.mid; wrF = handF = a2.end;
  } else {
    elN = pt(shN, q.bP, 38 * k); wrN = pt(elN, q.bP + q.aP, 32 * k); handN = pt(wrN, q.bP + q.aP, 6);
    elF = pt(shF, q.bL, 38 * k); wrF = pt(elF, q.bL + q.aL, 32 * k); handF = pt(wrF, q.bL + q.aL, 6);
  }
  let knN, anN, knF, anF;
  if (ex.ancre) {
    const a1 = ik(hip, footN, 46, 46, -1), a2 = ik(hip, footF, 46, 46, -1);
    knN = a1.mid; anN = a1.end; knF = a2.mid; anF = a2.end;
  } else {
    knN = pt(hip, q.cP, 46); anN = pt(knN, q.cP - q.gP, 46);
    knF = pt(hip, q.cL, 46); anF = pt(knF, q.cL - q.gL, 46);
    anN = [anN[0], Math.min(anN[1], SOL)]; anF = [anF[0], Math.min(anF[1], SOL)];
  }
  const ang = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / R;
  const thN = lerp(hip, knN, 0.35), thF = lerp(hip, knF, 0.35);
  const tStart = pt(hip, tA, 6);
  const ctrl = pt(lerp(tStart, top, 0.5), tA + 90, q.dos * 1.6);
  const torso = q.dos ? `M${P(tStart)}Q${P(ctrl)} ${P(top)}` : M(tStart, top);
  const eye = pt(pt(head, hA - 90, 10), hA, 3);
  const nose = M(pt(head, hA - 70, 17), pt(head, hA - 96, 22.5), pt(head, hA - 110, 17)) + 'Z';
  const hair = `M${P(pt(head, hA - 25, 18))}A18 18 0 0 0 ${P(pt(head, hA + 110, 18))}Q${P(pt(head, hA + 40, 4))} ${P(pt(head, hA - 25, 18))}Z`;
  const murs = (ex.mur ? `<rect x="${ex.mur + 2}" y="20" width="10" height="250" rx="2" fill="${C.mur}"/>` : '') +
    (ex.murG ? `<rect x="${ex.murG - 12}" y="20" width="10" height="250" rx="2" fill="${C.mur}"/>` : '');
  return [
    `<ellipse cx="150" cy="268" rx="110" ry="7" fill="${C.sol}"/>`, murs,
    line(M(hip, knF, anF), C.peauLoin, 14), line(pied(knF, anF, 1), C.chaussureLoin, 10),
    line(M(shF, elF, wrF), C.peauLoin, 11.5), line(M(shF, pt(shF, ang(shF, elF), 14 * Math.min(1, k + 0.3))), C.tshirtLoin, 17), disc(handF, 7, C.peauLoin),
    line(M(thF, tStart, thN), C.short, 22),
    line(M(top, neckTop), C.peauOmbre, 13),
    `<path d="${torso}" stroke="${C.tshirt}" stroke-width="34" fill="none" stroke-linecap="round"/>`,
    disc(head, 18, C.peau),
    `<path d="${nose}" fill="${C.peau}" stroke="${C.peauOmbre}" stroke-width="1.2" stroke-linejoin="round"/>`,
    `<path d="${hair}" fill="${C.cheveux}"/>`, disc(eye, 1.9, C.chaussure),
    line(M(hip, knN, anN), C.peau, 14), line(pied(knN, anN, 1), C.chaussure, 10),
    line(M(shN, elN, wrN), C.peau, 11.5), line(M(shN, pt(shN, ang(shN, elN), 14 * Math.min(1, k + 0.3))), C.tshirt, 17), disc(handN, 7, C.peau),
  ].join('');
}

function mains(q, ex) {
  const W = [138, 150];
  const a = q.poignet * R, c = Math.cos(a), s = Math.sin(a);
  const sp = Math.sin(q.prono * R);
  const ys = 1 + 0.55 * Math.abs(sp);
  const L = (x, y) => [W[0] + x * c - y * ys * s, W[1] + x * s + y * ys * c];
  const finger = (y0, kk, extra) => {
    let x = 60, y = y0, an = 0;
    const pts = [L(x, y)], lens = [24 * kk, 17 * kk, 13 * kk];
    lens.forEach((len, j) => { an += (q.doigts * 88 - (extra || 0) * (j === 0 ? 1 : 0.4)) * R; x += Math.cos(an) * len; y += Math.sin(an) * len; pts.push(L(x, y)); });
    return pts;
  };
  const F1 = finger(-12, 1, q.doigt1), F2 = finger(-4, 1.08), F3 = finger(4, 1), F4 = finger(11, 0.82);
  let tx = 10, ty = 12, ta = 38 * R;
  const T = [L(tx, ty)];
  [18, 15].forEach((len) => { ta += q.doigts * 45 * R; tx += Math.cos(ta) * len; ty += Math.sin(ta) * len; T.push(L(tx, ty)); });
  const palmCol = sp > 0.35 ? C.paume : C.peau;
  const palm = 'M' + [L(-6, -18), L(52, -17), L(62, -9), L(62, 13), L(30, 18), L(-6, 17)].map(P).join('L') + 'Z';
  let help = null;
  if (q.aide > 0.01) {
    if (ex.aideDos) help = L(36, -26);
    else { const tip = (q.doigt1 ? F1 : F2)[3]; help = [tip[0] + 10, tip[1] - 4]; }
  }
  const glowY = ex.zone === 'dessous' ? 170 : 130;
  const glowOp = ex.zone ? r1(0.2 + 0.45 * Math.min(1, Math.max(Math.abs(q.poignet) / 80, q.doigt1 / 60))) : 0;
  return [
    ex.zone ? `<ellipse cx="96" cy="${glowY}" rx="74" ry="15" fill="#2DD4BF" opacity="${glowOp}"/>` : '',
    line(M([-20, 150], W), C.peau, 44), line(M([-20, 150], [26, 150]), C.tshirt, 54),
    line(M(...F4), '#C99E7C', 9 * Math.min(ys, 1.2)), line(M(...F3), '#D2AA8A', 10), line(M(...F2), '#DAB596', 10),
    `<path d="${palm}" fill="${palmCol}" stroke="${palmCol}" stroke-width="8" stroke-linejoin="round"/>`,
    line(M(...F1), C.peau, 10), line(M(L(56, -14), L(58, 12)), C.peauOmbre, 1.5),
    line(M(...T), '#E8C8AB', 11),
    help ? `<g opacity="${r1(q.aide)}">${line(M([300, -10], help), C.aide, 34)}${disc(help, 17, C.aide)}</g>` : '',
  ].join('');
}

function priere(q) {
  const h = q.h, inv = q.inv > 0.5;
  const wy = 150 + 60 * h;
  const elL = [52, 246 - 20 * h], elR = [248, 246 - 20 * h];
  const wrL = [138, wy], wrR = [162, wy];
  const dir = inv ? 1 : -1;
  const tip = [150, wy + dir * 74];
  const hand = (wr, side) => {
    const mid = [150 + side * 2, wy + dir * 34];
    return `<path d="M${P(wr)}Q${P([150 + side * 16, wy + dir * 30])} ${P(tip)}L${P(mid)}Z" fill="${side < 0 ? C.peau : '#D9B596'}" stroke="${side < 0 ? C.peau : '#D9B596'}" stroke-width="7" stroke-linejoin="round"/>`;
  };
  return [
    `<path d="M10 300L10 268Q150 236 290 268L290 300Z" fill="${C.tshirt}"/>`,
    line(M([30, 300], elL, wrL), C.peau, 26), line(M([270, 300], elR, wrR), C.peauOmbre, 26),
    line(M([20, 300], [44, 262]), C.tshirt, 34), line(M([280, 300], [256, 262]), C.tshirtLoin, 34),
    hand(wrR, 1), hand(wrL, -1),
    line(M([150, wy + dir * 8], [150, wy + dir * 70]), '#B48766', 1.2),
  ].join('');
}

export function figureSVG(ex, q, mirror) {
  const body = ex.vue === 'profil' ? profil(q, ex) : ex.vue === 'mains' ? mains(q, ex) : ex.vue === 'priere' ? priere(q) : face(q, ex);
  return mirror ? `<g transform="translate(300 0) scale(-1 1)">${body}</g>` : body;
}
