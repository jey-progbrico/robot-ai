// Belzé — suivi de la rotation (pan) avec la fourche optique C0005 et le disque à fenêtres.
// Code pur (sans Arduino) pour pouvoir le tester sur ordinateur : firmware/tests/test_pan.cpp
//
// Disque : 24 fenêtres régulières (une tous les 15°), dont celle du zéro, large.
// La fourche voit une alternance « fenêtre / plein ». Chaque changement = environ un demi-pas (7,5°).
// Le zéro = une portion beaucoup plus longue que la moyenne des 4 précédentes (vitesse à peu près constante).
#pragma once
#include <stdint.h>
#include <math.h>

struct PanSuivi {
  float pas = 15.0f;        // degrés entre deux fenêtres
  float seuilZero = 1.8f;   // une portion 1,8 × plus longue que les précédentes du même niveau = repère du zéro
  // état
  bool connu = false;       // position absolue connue (zéro vu, ou reprise de la mémoire)
  bool zeroVu = false;      // mis à vrai à chaque passage du repère (à lire puis remettre à faux)
  float pos = 0;            // degrés, au dernier changement
  float largeurZero = 0;    // largeur mesurée du repère (pour le diagnostic)
  float demiFenetre = 4.0f; // demi-largeur moyenne d'une fenêtre ordinaire (mesurée en marche)
  int niveauOuvert = -1;    // niveau de la fourche dans une fenêtre (appris au passage du zéro)
  int sens = 0;             // sens du moteur (+1 / -1 / 0), donné par le programme
  uint32_t tDernier = 0;    // instant du dernier changement (µs)
  uint32_t durees[4] = {0, 0, 0, 0};
  uint8_t nbDurees = 0;     // nombre de durées valides (≤ 4)
  uint32_t changements = 0; // compteur total (diagnostic)
  float vitesse = 0;        // degrés par µs (≥ 0)

  void oublierVitesse() { nbDurees = 0; vitesse = 0; }
  float demiPeriode() const {
    if (nbDurees < 3) return 0;
    uint32_t m = 0;
    for (int i = 0; i + 1 < nbDurees; i++) { uint32_t p = durees[i] + durees[i + 1]; if (p > m) m = p; }
    return m / 2.0f;
  }
  static float arrondi(float x) { return floorf(x + 0.5f); }

  // Un changement d'état de la fourche (déjà débarrassé des parasites), à l'instant t (µs).
  // niveau = niveau APRÈS le changement. stable = le moteur tourne à vitesse constante depuis un moment
  // (le repère du zéro n'est cherché que là).
  void changement(uint32_t t, int niveau, bool stable) {
    changements++;
    uint32_t d = t - tDernier;
    bool premier = (tDernier == 0);
    tDernier = t;
    if (sens == 0) { oublierVitesse(); return; }
    if (premier) { pos += sens * pas / 2; return; }   // première portion : durée inconnue
    int fini = !niveau;                       // niveau de la portion qui vient de se terminer
    // durée « typique » d'une portion = moitié d'une période complète (fenêtre + plein = 15° exactement).
    // On prend la plus longue des paires de portions récentes : une paire avec un petit bout près du zéro est plus courte.
    float moyenne = demiPeriode();
    float v = moyenne > 0 ? (pas / 2) / moyenne : vitesse;   // degrés par µs
    if (moyenne > 0) {
      float r = d / moyenne;
      // comparaison avec les portions du même niveau (une sur deux) : fenêtres et pleins n'ont pas la même largeur
      float memeNiveau = (nbDurees >= 4 && durees[3] > durees[1]) ? durees[3] : durees[1];   // la plus longue (pas un petit bout)
      float rMeme = memeNiveau > 0 ? d / memeNiveau : 0;
      // une fois la position connue, le repère n'est accepté que là où il doit être (près de 0°)
      bool plausible = !connu || fabsf(pos) < 40.0f;
      if (stable && plausible && rMeme > seuilZero && r > 1.2f && r < 12.0f) {   // portion très longue : le repère du zéro
        largeurZero = r * pas / 2;
        pos = sens * largeurZero / 2;               // on vient d'en sortir
        niveauOuvert = fini;
        connu = true; zeroVu = true;
        oublierVitesse(); vitesse = v;              // les petits bouts autour du repère ne doivent pas fausser la suite
        return;
      }
      if (r > 3.0f) { oublierVitesse(); pos += sens * pas / 2; return; }   // arrêt, à-coup
    }
    if (connu && niveauOuvert >= 0 && v > 0) {
      float parcouru = v * d; if (parcouru > 1.6f * pas) parcouru = 1.6f * pas;
      if (fini == niveauOuvert) {
        // on sort d'une fenêtre : son centre est un multiple exact de 15°
        float demi = parcouru / 2;
        float centre = arrondi((pos + sens * demi) / pas) * pas;
        if (centre != 0 && demi > 0.5f && demi < pas / 2) demiFenetre = 0.8f * demiFenetre + 0.2f * demi;
        pos = centre + sens * demi;
      } else {
        // on entre dans une fenêtre : son bord est à une demi-largeur de son centre
        float demi = demiFenetre;
        float centre = arrondi((pos + sens * parcouru + sens * demi) / pas) * pas;
        if (centre == 0 && largeurZero > 0) demi = largeurZero / 2;
        pos = centre - sens * demi;
      }
    } else {
      pos += sens * pas / 2;
    }
    for (int i = 3; i > 0; i--) durees[i] = durees[i - 1];
    durees[0] = d;
    if (nbDurees < 4) nbDurees++;
    if (nbDurees >= 3) vitesse = (pas / 2) / demiPeriode();
    else if (vitesse <= 0) vitesse = (pas / 2) / d;   // première estimation, grossière
  }

  // Position estimée entre deux changements (interpolée, jamais plus d'un demi-pas au-delà).
  float estimation(uint32_t t, bool moteurTourne) const {
    if (!moteurTourne || sens == 0 || vitesse <= 0) return pos;
    float avance = vitesse * (float)(t - tDernier);
    if (avance > pas / 2) avance = pas / 2;
    return pos + sens * avance;
  }
};

// Filtre des parasites de la fourche : deux changements à moins de `minUs` s'annulent.
// On ne livre un changement que lorsqu'il est confirmé (le suivant est loin, ou le temps a passé).
struct FiltreFourche {
  uint32_t minUs = 1000;
  bool attente = false;
  uint32_t tAttente = 0;
  int nAttente = 0;
  // Reçoit un changement brut (instant, niveau après) ; renvoie vrai et remplit t/n si un changement précédent est confirmé.
  bool brut(uint32_t t, int niveau, uint32_t &tSortie, int &nSortie) {
    if (attente) {
      if (t - tAttente < minUs) { attente = false; return false; }   // aller-retour parasite : on jette les deux
      tSortie = tAttente; nSortie = nAttente; tAttente = t; nAttente = niveau; return true;
    }
    attente = true; tAttente = t; nAttente = niveau; return false;
  }
  // À appeler souvent : confirme le changement en attente quand plus rien n'est venu.
  bool temps(uint32_t maintenant, uint32_t &tSortie, int &nSortie) {
    if (attente && maintenant - tAttente >= minUs) { attente = false; tSortie = tAttente; nSortie = nAttente; return true; }
    return false;
  }
};
