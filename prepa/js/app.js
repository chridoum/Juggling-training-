import { SEANCES, AGRES, exo } from './data.js';
import { figureSVG, poseAt, full } from './figure.js';
import * as store from './store.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');
let stopView = null; // nettoyage de la vue en cours (animation, minuteur…)

// ---------- Outils ----------

const ICONES = {
  retour: '<path d="M15 5l-7 7 7 7"/>',
  fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
  prec: '<path d="M6 5v14M19 5l-9 7 9 7z"/>',
  suiv: '<path d="M18 5v14M5 5l9 7-9 7z"/>',
  voix: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
  muet: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  soleil: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.5"/>',
  vague: '<path d="M4 18c4-1 6-5 8-12M12 6c2 7 4 11 8 12"/>',
};
const icone = (n, taille = 22, cls = '') => `<svg class="ic ${cls}" width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n]}</svg>`;

const seanceDe = (id) => SEANCES.find((s) => s.id === id);
const court = (nom) => { const c = nom.replace(/^Échauffement |^Étirements /, ''); return c.charAt(0).toUpperCase() + c.slice(1); };
const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const vueNom = { face: 'Vue de face', profil: 'Vue de profil', mains: 'Gros plan main', priere: 'Gros plan mains' };

// Les étapes d'une séance : chaque exercice, en double s'il se fait de chaque côté.
function etapes(seance) {
  const out = [];
  seance.exos.forEach((id, i) => {
    const e = exo(id);
    if (!e) return;
    if (e.cotes) {
      out.push({ e, i, cote: 'droit', miroir: false });
      out.push({ e, i, cote: 'gauche', miroir: true });
    } else out.push({ e, i, cote: null, miroir: false });
  });
  return out;
}

function dureeEstimee(seance) {
  const r = store.reglages();
  const et = etapes(seance);
  let s = r.prepa;
  et.forEach((x, k) => {
    s += x.e.duree;
    if (k < et.length - 1) s += et[k + 1].e === x.e ? 5 : r.repos;
  });
  return Math.round(s / 60);
}

// Une figure animée dans un <svg> : renvoie une fonction d'arrêt.
function animer(svg, e, opts = {}) {
  let t0 = performance.now(), raf = 0, pause = 0, enPause = false;
  const boucle = (now) => {
    if (!enPause) {
      const t = (now - t0 - pause) * (opts.vitesse || 1);
      svg.innerHTML = figureSVG(e.anim, poseAt(e.anim, t).pose, opts.miroir ? opts.miroir() : false);
    }
    raf = requestAnimationFrame(boucle);
  };
  raf = requestAnimationFrame(boucle);
  let debutPause = 0;
  return {
    stop: () => cancelAnimationFrame(raf),
    pause: (p) => {
      if (p && !enPause) { enPause = true; debutPause = performance.now(); }
      if (!p && enPause) { enPause = false; pause += performance.now() - debutPause; }
    },
    reset: () => { t0 = performance.now(); pause = 0; },
  };
}

const vignette = (e) => {
  const p = e.poses[Math.min(1, e.poses.length - 1)];
  return `<svg viewBox="0 0 300 300" aria-hidden="true">${figureSVG(e.anim, full(p), false)}</svg>`;
};

// ---------- Son et voix ----------

let ctx = null;
function debloquerSon() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
}
function bip(freq = 880, dur = 0.12) {
  if (!store.reglages().bips || !ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
}
let voixMuette = false;
function dire(texte) {
  if (!store.reglages().voix || voixMuette || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texte);
    u.lang = 'fr-FR'; u.rate = 1.02;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('fr'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* pas de synthèse vocale */ }
}

// ---------- Vues ----------

function vueAccueil() {
  const r = store.reglages();
  const ag = r.agres;
  const ech = SEANCES.filter((s) => s.type === 'echauffement' && (ag === 'tous' || s.agres === 'tous' || s.agres === ag));
  const etir = SEANCES.filter((s) => s.type === 'etirement');
  const principal = ag === 'tous' ? seanceDe('general') : seanceDe(ag);
  const n = store.serie();
  const ligne = (s) => `
    <a class="ligne" href="#/seance/${s.id}">
      <span><b>${court(s.nom)}</b><small>${s.sous}</small></span>
      <span class="min">${dureeEstimee(s)} min</span>
    </a>`;
  app.innerHTML = `
    <section class="page">
      <div class="entete">
        <div class="marque">PRÉPA JONGLE</div>
        <div class="serie">${n ? n + (n > 1 ? " jours d'affilée" : ' jour') : ''}</div>
      </div>
      <h1>Prêt à lancer&nbsp;?</h1>
      <div class="puces" role="group" aria-label="Agrès">
        ${AGRES.map((a) => `<button class="puce ${a.id === ag ? 'on' : ''}" data-agres="${a.id}">${a.nom}</button>`).join('')}
      </div>
      <div class="cartes">
        <a class="carte sombre" href="#/seance/${principal.id}">
          ${icone('soleil', 26, 'orange')}
          <b>Avant de jongler</b><small>Échauffement · ${dureeEstimee(principal)} min</small>
        </a>
        <a class="carte" href="#/seance/etir-general">
          ${icone('vague', 26, 'rouille')}
          <b>Après la séance</b><small>Étirements · ${dureeEstimee(seanceDe('etir-general'))} min</small>
        </a>
      </div>
      <h2>ÉCHAUFFEMENTS</h2>
      <div class="liste">${ech.map(ligne).join('')}</div>
      <h2>ÉTIREMENTS</h2>
      <div class="liste">${etir.map(ligne).join('')}</div>
    </section>`;
  app.querySelectorAll('[data-agres]').forEach((b) => b.addEventListener('click', () => { store.setReglage('agres', b.dataset.agres); vueAccueil(); }));
}

function vueSeance(id) {
  const s = seanceDe(id);
  if (!s) return (location.hash = '#/');
  const zones = [...new Set(s.exos.flatMap((x) => exo(x).zone.split(/, | \(/)[0]))].slice(0, 5);
  app.innerHTML = `
    <section class="detail">
      <div class="bandeau">
        <a class="rond" href="#/" aria-label="Retour">${icone('retour')}</a>
        <div class="sur ${s.type}">${s.type === 'echauffement' ? 'AVANT DE JONGLER' : 'APRÈS LA SÉANCE'}</div>
        <h1>${s.nom}</h1>
        <div class="meta"><span>${dureeEstimee(s)} min</span><span>${s.exos.length} exercices</span><span>Sans matériel</span></div>
        <div class="tags">${zones.map((z) => `<span>${z}</span>`).join('')}</div>
      </div>
      <div class="exos">
        ${s.exos.map((x, i) => { const e = exo(x); return `
          <a class="exo" href="#/exercice/${e.id}">
            <span class="vign">${vignette(e)}</span>
            <span class="txt"><b>${e.nom}</b><small>${e.zone}${e.cotes ? ' · chaque côté' : ''}</small></span>
            <span class="duree">${e.reps ? '×10' : e.duree + ' s'}</span>
          </a>`; }).join('')}
      </div>
      <div class="pied"><button class="bouton ${s.type}" id="go">Commencer</button></div>
    </section>`;
  document.getElementById('go').addEventListener('click', () => { debloquerSon(); location.hash = '#/lecture/' + s.id; });
}

function vueExercice(id) {
  const e = exo(id);
  if (!e) return (location.hash = '#/');
  app.innerHTML = `
    <section class="fiche ${e.type}">
      <div class="haut"><button class="rond" id="ret" aria-label="Retour">${icone('fermer')}</button><span>${vueNom[e.vue]}</span><span class="vide"></span></div>
      <div class="scene"><svg id="fig" viewBox="0 0 300 300" role="img" aria-label="${e.nom}"></svg></div>
      <div class="infos">
        <div class="zone">${e.type === 'etirement' ? 'Zone étirée' : 'Zone travaillée'} : ${e.zone.toLowerCase()}</div>
        <h1>${e.nom}</h1>
        <div class="meta">${e.reps || e.duree + ' s'}${e.cotes ? ' · de chaque côté' : ''}</div>
        <p>${e.consigne}</p>
      </div>
    </section>`;
  document.getElementById('ret').addEventListener('click', () => (history.length > 1 ? history.back() : (location.hash = '#/')));
  const a = animer(document.getElementById('fig'), e);
  stopView = () => a.stop();
}

function vueLecture(id) {
  const s = seanceDe(id);
  if (!s) return (location.hash = '#/');
  const r = store.reglages();
  const et = etapes(s);
  const debut = Date.now();
  let k = 0, phase = 'prepa', reste = r.prepa, pause = false, fini = false, dernier = performance.now(), raf = 0, bipDit = -1;
  let anim = null, wake = null;
  voixMuette = false;

  app.innerHTML = `
    <section class="lecteur ${s.type}">
      <div class="haut">
        <button class="rond" id="quit" aria-label="Quitter la séance">${icone('fermer')}</button>
        <span id="compteur"></span>
        <button class="rond" id="muet" aria-label="Couper la voix">${icone('voix')}</button>
      </div>
      <div class="segments" id="seg"></div>
      <div class="scene"><svg id="fig" viewBox="0 0 300 300" role="img"></svg><div class="etat" id="etat"></div></div>
      <div class="infos">
        <div class="zone" id="zone"></div>
        <h1 id="nom"></h1>
        <div class="chrono" id="chrono"></div>
        <p id="consigne"></p>
      </div>
      <div class="commandes">
        <button class="rond grand" id="prec" aria-label="Exercice précédent">${icone('prec')}</button>
        <button class="lecture" id="pp" aria-label="Pause"></button>
        <button class="rond grand" id="suiv" aria-label="Exercice suivant">${icone('suiv')}</button>
      </div>
      <div class="ensuite" id="ensuite"></div>
      <div class="voile" id="voile" hidden>
        <div class="boite">
          <b>Quitter la séance&nbsp;?</b>
          <p>Ta progression de cette séance ne sera pas enregistrée.</p>
          <div class="deux"><button class="bouton clair" id="rester">Continuer</button><button class="bouton" id="partir">Quitter</button></div>
        </div>
      </div>
    </section>`;
  const $ = (x) => document.getElementById(x);
  $('seg').style.gridTemplateColumns = `repeat(${s.exos.length}, minmax(0, 1fr))`;

  const afficherEtape = () => {
    const x = et[k];
    const prochain = phase === 'travail' ? et[k + 1] : x;
    $('compteur').textContent = `Exercice ${x.i + 1} / ${s.exos.length}`;
    $('seg').innerHTML = s.exos.map((_, i) => `<i class="${i < x.i ? 'fait' : i === x.i ? 'cours' : ''}"></i>`).join('');
    $('zone').textContent = (x.e.type === 'etirement' ? 'Zone étirée : ' : 'Zone travaillée : ') + x.e.zone.toLowerCase();
    $('nom').textContent = x.e.nom;
    $('consigne').textContent = x.e.consigne;
    const cote = x.cote ? (x.cote === 'droit' ? 'Côté droit' : 'Côté gauche') : '';
    $('etat').textContent = phase === 'prepa' ? 'Prêt ?' : phase === 'repos' ? (et[k].e === (et[k - 1] || {}).e ? 'Changez de côté' : 'Repos') : cote;
    $('etat').className = 'etat ' + (phase !== 'travail' ? 'fort' : cote ? 'cote' : 'vide');
    $('ensuite').innerHTML = prochain && phase === 'travail' && et[k + 1]
      ? `<span>ENSUITE</span><b>${et[k + 1].e.nom}${et[k + 1].cote ? (et[k + 1].e === x.e ? ' (côté gauche)' : '') : ''}</b><em>${et[k + 1].e.reps ? '×10' : et[k + 1].e.duree + ' s'}</em>`
      : phase === 'travail' ? '<span>DERNIER EXERCICE</span>' : `<span>${x.e.reps || x.e.duree + ' s'}${x.cote ? ' · ' + cote.toLowerCase() : ''}</span>`;
    if (anim) anim.stop();
    anim = animer($('fig'), x.e, { miroir: () => et[k].miroir });
    anim.pause(pause);
  };

  const lancer = (nouvellePhase) => {
    phase = nouvellePhase;
    const x = et[k];
    if (phase === 'prepa') { reste = r.prepa; dire('Prêt ? ' + x.e.nom + (x.cote ? ', côté droit' : '')); }
    if (phase === 'travail') { reste = x.e.duree; bip(1320, 0.25); if (!x.cote || x.cote === 'droit') dire(x.e.reps ? 'C\'est parti, ' + x.e.reps : 'C\'est parti'); }
    if (phase === 'repos') {
      const meme = et[k].e === et[k - 1].e;
      reste = meme ? 5 : r.repos;
      dire(meme ? 'Changez de côté' : 'Repos. Ensuite : ' + x.e.nom);
    }
    bipDit = -1;
    afficherEtape();
  };

  const terminer = () => {
    fini = true;
    const duree = Math.round((Date.now() - debut) / 1000);
    const idx = store.ajouterSeance({ date: new Date().toISOString(), seance: s.id, type: s.type, duree, exos: s.exos.length });
    dire('Séance terminée. Bravo !');
    location.hash = `#/fin/${s.id}/${idx}/${duree}`;
  };

  const suivant = () => {
    if (k >= et.length - 1) return terminer();
    k++;
    lancer('repos');
  };
  const precedent = () => {
    const iCourant = et[k].i;
    let j = k;
    // Retour au début de l'exercice en cours, ou au précédent si on y est déjà.
    while (j > 0 && et[j - 1].i === iCourant) j--;
    if (j === k && phase !== 'travail' && k > 0) { j = k - 1; while (j > 0 && et[j - 1].i === et[k - 1].i) j--; }
    else if (j === k && reste > et[k].e.duree - 2 && k > 0) { j = k - 1; while (j > 0 && et[j - 1].i === et[k - 1].i) j--; }
    k = j;
    lancer('travail');
  };

  const majPause = () => {
    $('pp').innerHTML = pause
      ? '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>'
      : '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    $('pp').setAttribute('aria-label', pause ? 'Reprendre' : 'Pause');
    if (anim) anim.pause(pause);
  };

  const tic = (now) => {
    const dt = (now - dernier) / 1000;
    dernier = now;
    if (!pause && !fini) {
      reste -= dt;
      const entier = Math.ceil(reste);
      if (entier <= 3 && entier >= 1 && entier !== bipDit) { bipDit = entier; bip(880, 0.12); }
      if (reste <= 0) {
        if (phase === 'prepa' || phase === 'repos') lancer('travail');
        else suivant();
      }
    }
    if (!fini) {
      $('chrono').textContent = mmss(reste);
      $('chrono').className = 'chrono ' + phase;
      raf = requestAnimationFrame(tic);
    }
  };

  $('pp').addEventListener('click', () => { debloquerSon(); pause = !pause; majPause(); });
  $('suiv').addEventListener('click', () => { debloquerSon(); if (phase !== 'travail') lancer('travail'); else suivant(); });
  $('prec').addEventListener('click', () => { debloquerSon(); precedent(); });
  $('muet').addEventListener('click', () => {
    voixMuette = !voixMuette;
    if (voixMuette && 'speechSynthesis' in window) speechSynthesis.cancel();
    $('muet').innerHTML = icone(voixMuette ? 'muet' : 'voix');
    $('muet').setAttribute('aria-label', voixMuette ? 'Remettre la voix' : 'Couper la voix');
  });
  let pauseAvant = false;
  $('quit').addEventListener('click', () => { pauseAvant = pause; pause = true; majPause(); $('voile').hidden = false; });
  $('rester').addEventListener('click', () => { $('voile').hidden = true; pause = pauseAvant; majPause(); });
  $('partir').addEventListener('click', () => { fini = true; location.hash = '#/seance/' + s.id; });

  if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then((w) => { wake = w; }).catch(() => {});
  const auRetour = () => { if (document.visibilityState === 'visible' && 'wakeLock' in navigator && !fini) navigator.wakeLock.request('screen').then((w) => { wake = w; }).catch(() => {}); };
  document.addEventListener('visibilitychange', auRetour);

  majPause();
  lancer('prepa');
  raf = requestAnimationFrame(tic);
  stopView = () => {
    fini = true;
    cancelAnimationFrame(raf);
    if (anim) anim.stop();
    if (wake) wake.release().catch(() => {});
    document.removeEventListener('visibilitychange', auRetour);
    if ('speechSynthesis' in window && !location.hash.startsWith('#/fin')) speechSynthesis.cancel();
  };
}

function semaine() {
  const h = store.historique();
  const lundi = new Date(); lundi.setHours(0, 0, 0, 0);
  lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7));
  return ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, i) => {
    const d = new Date(lundi); d.setDate(lundi.getDate() + i);
    const j = store.jour(d);
    const types = new Set(h.filter((x) => store.jour(x.date) === j).map((x) => x.type));
    const cls = types.has('echauffement') && types.has('etirement') ? 'deux' : types.has('echauffement') ? 'ech' : types.has('etirement') ? 'eti' : '';
    return `<div class="jour"><small>${l}</small><i class="${cls}${j === store.jour(new Date()) ? ' auj' : ''}"></i></div>`;
  }).join('');
}

function vueFin(id, idx, duree) {
  const s = seanceDe(id);
  if (!s) return (location.hash = '#/');
  const n = store.serie();
  const h = store.historique()[Number(idx)];
  let choix = (h && h.ressenti) || null;
  const rend = () => {
    app.innerHTML = `
      <section class="fin">
        <div class="bandeau">
          <div class="coche">${icone('ok', 30)}</div>
          <h1>${s.type === 'echauffement' ? 'Échauffement terminé' : 'Étirements terminés'}</h1>
          <p>${court(s.nom)}</p>
          <div class="stats">
            <div><b>${mmss(Number(duree))}</b><small>durée</small></div>
            <div><b>${s.exos.length}</b><small>exercices</small></div>
            <div><b>${n}</b><small>${n > 1 ? "jours d'affilée" : 'jour'}</small></div>
          </div>
        </div>
        <div class="corps">
          <h2>RESSENTI</h2>
          <div class="trois">${[['facile', 'Facile'], ['bien', 'Juste bien'], ['dur', 'Difficile']].map(([v, l]) => `<button class="choix ${choix === v ? 'on' : ''}" data-r="${v}">${l}</button>`).join('')}</div>
          <h2>CETTE SEMAINE</h2>
          <div class="semaine">${semaine()}</div>
          <div class="legende"><span><i class="ech"></i>échauffement</span><span><i class="eti"></i>étirements</span></div>
        </div>
        <div class="pied">
          ${s.type === 'echauffement'
            ? '<a class="bouton echauffement" href="#/">Aller jongler</a><a class="bouton clair" href="#/seance/etir-general">Plus tard : les étirements</a>'
            : '<a class="bouton etirement" href="#/">Terminer</a>'}
        </div>
      </section>`;
    app.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => { choix = b.dataset.r; store.setRessenti(Number(idx), choix); rend(); }));
  };
  rend();
}

function vueHistorique() {
  const h = store.historique().slice().reverse();
  const total = store.historique().length;
  const nom = (id) => (seanceDe(id) || { nom: id }).nom;
  const res = { facile: 'Facile', bien: 'Juste bien', dur: 'Difficile' };
  const fmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  app.innerHTML = `
    <section class="page">
      <div class="entete"><div class="marque">PRÉPA JONGLE</div></div>
      <h1>Historique</h1>
      <div class="chiffres">
        <div><b>${store.serie()}</b><small>jours d'affilée</small></div>
        <div><b>${total}</b><small>séances</small></div>
        <div><b>${Math.round(store.historique().reduce((a, x) => a + (x.duree || 0), 0) / 60)}</b><small>minutes</small></div>
      </div>
      <h2>CETTE SEMAINE</h2>
      <div class="semaine">${semaine()}</div>
      <h2>SÉANCES</h2>
      <div class="liste">
        ${h.length ? h.slice(0, 60).map((x) => `
          <div class="ligne statique">
            <span><b>${nom(x.seance)}</b><small>${fmt.format(new Date(x.date))} · ${heure.format(new Date(x.date))}${x.ressenti ? ' · ' + res[x.ressenti] : ''}</small></span>
            <span class="min">${mmss(x.duree || 0)}</span>
          </div>`).join('') : '<p class="vide-msg">Aucune séance pour l\'instant. Lance un échauffement depuis l\'accueil.</p>'}
      </div>
    </section>`;
}

function vueReglages() {
  const r = store.reglages();
  const opt = (k, vals, unite) => vals.map((v) => `<button class="puce ${r[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}">${v} ${unite}</button>`).join('');
  app.innerHTML = `
    <section class="page">
      <div class="entete"><div class="marque">PRÉPA JONGLE</div></div>
      <h1>Réglages</h1>
      <div class="reglage"><label for="voix">Voix (annonces)</label><input type="checkbox" id="voix" ${r.voix ? 'checked' : ''}></div>
      <div class="reglage"><label for="bips">Bips (3 dernières secondes)</label><input type="checkbox" id="bips" ${r.bips ? 'checked' : ''}></div>
      <h2>PRÉPARATION AVANT LE 1ER EXERCICE</h2>
      <div class="puces">${opt('prepa', [5, 10, 15], 's')}</div>
      <h2>REPOS ENTRE LES EXERCICES</h2>
      <div class="puces">${opt('repos', [5, 10, 15, 20], 's')}</div>
      <h2>DONNÉES</h2>
      <p class="note">Tout reste sur ce téléphone : rien n'est envoyé sur internet.</p>
      <button class="bouton clair" id="effacer">Effacer l'historique</button>
      <div class="voile" id="voile" hidden>
        <div class="boite"><b>Effacer l'historique&nbsp;?</b><p>Toutes les séances enregistrées seront supprimées.</p>
          <div class="deux"><button class="bouton clair" id="non">Annuler</button><button class="bouton" id="oui">Effacer</button></div></div>
      </div>
    </section>`;
  ['voix', 'bips'].forEach((k) => document.getElementById(k).addEventListener('change', (ev) => store.setReglage(k, ev.target.checked)));
  app.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { store.setReglage(b.dataset.k, Number(b.dataset.v)); vueReglages(); }));
  const voile = document.getElementById('voile');
  document.getElementById('effacer').addEventListener('click', () => { voile.hidden = false; });
  document.getElementById('non').addEventListener('click', () => { voile.hidden = true; });
  document.getElementById('oui').addEventListener('click', () => { store.effacerHistorique(); vueReglages(); });
}

// ---------- Navigation ----------

function route() {
  if (stopView) { stopView(); stopView = null; }
  const [, page, a, b, c] = (location.hash || '#/').split('/');
  const plein = page === 'lecture' || page === 'exercice' || page === 'seance' || page === 'fin';
  nav.hidden = plein;
  document.body.classList.toggle('plein', plein);
  nav.querySelectorAll('a').forEach((l) => l.classList.toggle('on', l.dataset.page === (page || '')));
  window.scrollTo(0, 0);
  if (page === 'seance') vueSeance(a);
  else if (page === 'exercice') vueExercice(a);
  else if (page === 'lecture') vueLecture(a);
  else if (page === 'fin') vueFin(a, b, c);
  else if (page === 'historique') vueHistorique();
  else if (page === 'reglages') vueReglages();
  else vueAccueil();
}

window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {}));
}

// Les voix se chargent parfois en retard.
if ('speechSynthesis' in window) speechSynthesis.getVoices();

