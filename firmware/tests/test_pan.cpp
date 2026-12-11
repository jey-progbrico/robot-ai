// Test sur ordinateur du suivi de rotation : g++ -O2 -o /tmp/tp firmware/tests/test_pan.cpp && /tmp/tp
// Simule le disque imprimé (24 fenêtres de 2,2 mm, celle du zéro de 5 mm, à r = 14,6 mm) devant la fourche.
#include "../belze-corps/pan.h"
#include <cstdio>
#include <cstdlib>
#include <vector>
const double R = 14.6, PI = 3.14159265358979;
double fente = 0.5;  // largeur du faisceau de la fourche (mm)
// la fourche voit-elle la lumière à l'angle a (degrés, repère du disque) ?
bool ouvert(double a) {
  for (int i = 0; i < 24; i++) {
    double c = 15.0 * i, w = (i == 0 ? 5.0 : 2.2) - fente;   // fenêtre réduite de la largeur du faisceau
    double d = fmod(fabs(a - c) + 720.0, 360.0); if (d > 180) d = 360 - d;
    if (d * PI / 180 * R < w / 2) return true;
  }
  return false;
}
int essai(double depart, double vitesseDegS, double bruit, int sens, double duree, bool verbose) {
  PanSuivi p; FiltreFourche f; p.sens = sens;
  double a = depart; bool lv = ouvert(a); int nv = lv; uint32_t t = 1000; double pire = 0; int ok = 0;
  uint32_t out; int ol;
  for (double s = 0; s < duree; s += 20e-6) {
    double v = vitesseDegS * (1 + bruit * sin(s * 7.0));
    a += sens * v * 20e-6; t += 20;
    bool l = ouvert(a);
    if (l != lv) { lv = l; if (f.brut(t, l, out, ol)) p.changement(out, ol, true); }
    if (f.temps(t, out, ol)) p.changement(out, ol, true);
    if (p.connu) {
      double vrai = fmod(a + 540.0, 360.0) - 180.0, e = fabs(p.estimation(t, true) - vrai);
      if (e > 180) e = 360 - e;
      if (e > pire) pire = e; ok = 1;
    }
  }
  if (verbose) printf("départ %6.1f vit %5.0f°/s bruit %.2f sens %+d fente %.1f : zéro %s, largeur %.1f°, pire écart %.1f°\n", depart, vitesseDegS, bruit, sens, fente, ok ? "vu" : "PAS VU", p.largeurZero, pire);
  return ok && pire < 6.0;
}
int main() {
  int bons = 0, total = 0;
  for (double fe : {0.0, 0.3, 0.5, 0.8, 1.2}) { fente = fe;
    for (int sens : {1, -1}) for (double dep : {-170.0, -95.0, -20.0, 7.0, 60.0, 130.0}) for (double v : {40.0, 120.0, 230.0}) for (double b : {0.0, 0.15}) {
      total++; int ok = essai(dep, v, b, sens, 400.0 / v, false); bons += ok; if (!ok) essai(dep, v, b, sens, 400.0 / v, true);
    }
    essai(-60, 120, 0.1, 1, 3, true); essai(60, 120, 0.1, -1, 3, true);
  }
  printf("%d / %d essais bons\n", bons, total);
  return bons == total ? 0 : 1;
}
