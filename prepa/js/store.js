// Historique et réglages, gardés sur le téléphone (localStorage).

const KEY = 'prepa-jongle';
const DEFAUTS = { voix: true, bips: true, prepa: 5, repos: 10, agres: 'tous' };

function lire() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { historique: v.historique || [], reglages: { ...DEFAUTS, ...(v.reglages || {}) } };
  } catch (e) {
    return { historique: [], reglages: { ...DEFAUTS } };
  }
}

function ecrire(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* stockage plein ou bloqué */ }
}

export const reglages = () => lire().reglages;
export function setReglage(k, val) { const v = lire(); v.reglages[k] = val; ecrire(v); }

export const historique = () => lire().historique;
export function ajouterSeance(entree) {
  const v = lire();
  v.historique.push(entree);
  ecrire(v);
  return v.historique.length - 1;
}
export function setRessenti(index, ressenti) {
  const v = lire();
  if (v.historique[index]) { v.historique[index].ressenti = ressenti; ecrire(v); }
}
export function effacerHistorique() { const v = lire(); v.historique = []; ecrire(v); }

// Jour local au format AAAA-MM-JJ.
export function jour(d) {
  const x = new Date(d);
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}

// Jours d'affilée avec au moins une séance, jusqu'à aujourd'hui (ou hier si rien encore aujourd'hui).
export function serie() {
  const jours = new Set(historique().map((h) => jour(h.date)));
  const d = new Date();
  if (!jours.has(jour(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (jours.has(jour(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
