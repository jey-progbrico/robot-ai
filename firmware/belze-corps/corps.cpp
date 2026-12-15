// ============================================================================
// Belzé — corps « La prison » (V8) — programme complet de l'ESP32
// ----------------------------------------------------------------------------
// Rôle : le corps fait les réflexes (moteurs, capteurs, lumières) ; l'application du téléphone
// est le cerveau. Ils se parlent en Bluetooth (service UART Nordic), en texte, une ligne par commande.
//
// Commandes reçues (téléphone → corps) :
//   PING                         → PONG
//   ST                           tout arrêter
//   PAN <deg> [vit%]             tourner jusqu'à l'angle (0 = face, + = vers la gauche vue de face… selon le montage)
//   TOURNE <deg> [vit%]          tourner de tant de degrés
//   VERS <zone 1..5>             se tourner vers une zone tactile
//   INCL <deg> [vit%]            incliner le sceau (inclMin..inclMax, 0 = droit)
//   GESTE oui|non|danse|boude|reveil|colere|rire|cherche
//   DA                           danse (ancien nom)
//   MP <pct> <ms> / MI <pct> <ms> moteur de rotation / d'inclinaison en direct (essais, étalonnage)
//   ZERO                         chercher le repère du zéro de la rotation
//   CAL BAS | CAL DROIT | CAL FACE | CAL ANNULE   étalonnage guidé par l'application
//   LED r g b | LEDFX nom | AMB rouge bleu | ZL n mode | LUM v
//   CFG clé valeur | CFG? | CFG reset
//   DIAG 1|0 | ETAT? | WIFI … | MAJ … | REDEMARRE
// Messages envoyés (corps → téléphone) :
//   BONJOUR <version> corps=prison, ETAT … (toutes les 2 s), TOUCHE n, LACHE n ms, TAPE n, DOUBLE n,
//   LONG n, GLISSE a b, TEL 1|0, ARRIVE pan|incl, BLOQUE pan|incl, ZERO …, CAL …, BAT faible,
//   WIFI …, MAJ …, CFG …, DIAG …, ERREUR …
// ============================================================================
#include <Arduino.h>
#include <NimBLEDevice.h>   // Bluetooth léger (bibliothèque NimBLE-Arduino 2.5.2) : laisse de la place pour la suite
#include <Preferences.h>
#include <Adafruit_NeoPixel.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Update.h>
#include "driver/pulse_cnt.h"
#include "esp_sleep.h"
#include "version.h"
#include "pan.h"

// ---------- Broches (voir CABLAGE.md) ----------
const int P_TCRT = 23;            // téléphone posé (TCRT5000, sortie numérique)
const int P_AMB_BLEU = 22, P_AMB_ROUGE = 21;   // ruban d'ambiance (par transistors)
const int P_INC_A = 25, P_INC_B = 26;          // L9110S voie B : moteur d'inclinaison C0007
const int P_ROT_A = 18, P_ROT_B = 19;          // L9110S voie A : moteur de rotation N20
const int P_595_HORLOGE = 5, P_595_DONNEES = 17, P_595_VERROU = 15;
const int P_BARRE = 16;           // barrette de 8 LED WS2812
const int P_COD_A = 36, P_COD_B = 39;          // codeur du moteur d'inclinaison (entrées seules)
const int P_FOURCHE = 34;         // fourche C0005 : disque de rotation (entrée seule)
const int P_ZERO_INC = 35;        // fourche C0012 : zéro de l'inclinaison (entrée seule, réservée)
const int P_BATTERIE = 32;        // pont 100 kΩ / 47 kΩ
const int P_TOUCHE[5] = {4, 13, 14, 27, 33};   // zones tactiles 1 à 5
const int NB_LED = 8;

// ---------- Réglages (gardés dans la mémoire de l'ESP32) ----------
struct Reglage { const char *nom; int defaut; int mini; int maxi; int val; };
Reglage REG[] = {
  {"lum", 60, 0, 255, 0},          // luminosité de la barrette
  {"panInv", 0, 0, 1, 0},          // inverser le moteur de rotation
  {"panVit", 70, 20, 100, 0},      // vitesse maxi de rotation (%)
  {"panMin", 60, 10, 90, 0},       // puissance mini pour que la rotation démarre (%)
  {"panLim", 170, 30, 180, 0},     // butée logicielle de rotation (± degrés depuis la face)
  {"panOff", 0, -180, 180, 0},     // angle de la face par rapport au repère du zéro
  {"zone1", 0, -180, 180, 0},      // angle de la zone tactile 1 (depuis la face)
  {"zonePas", 72, -180, 180, 0},   // écart entre deux zones
  {"inclInv", 0, 0, 1, 0},         // inverser le moteur d'inclinaison
  {"inclK", 0, -32000, 32000, 0},  // points du codeur par degré × 100 (0 = pas étalonné)
  {"inclMin", -35, -60, 0, 0},     // inclinaison la plus basse (degrés)
  {"inclMax", 4, 0, 40, 0},        // inclinaison la plus haute
  {"inclRepos", -5, -60, 40, 0},   // position quand le téléphone est posé
  {"inclVeille", -30, -60, 40, 0}, // position sans téléphone
  {"inclVit", 100, 20, 100, 0},
  {"inclMinP", 70, 10, 100, 0},
  {"telInv", 0, 0, 1, 0},          // inverser le capteur du téléphone
  {"seuil", 12, 3, 60, 0},         // sensibilité globale des zones tactiles (% de baisse)
  {"seuil1", 0, 0, 60, 0},         // seuil individuel zone 1 (0 = utilise seuil global)
  {"seuil2", 0, 0, 60, 0},         // seuil individuel zone 2
  {"seuil3", 0, 0, 60, 0},         // seuil individuel zone 3
  {"seuil4", 0, 0, 60, 0},         // seuil individuel zone 4
  {"seuil5", 0, 0, 60, 0},         // seuil individuel zone 5
  {"dodo", 0, 0, 240, 0},          // minutes sans téléphone ni appli avant le sommeil profond (0 = jamais)
  {"pont", 3128, 1000, 6000, 0},   // rapport du pont de la batterie × 1000
  {"bat", 1, 0, 1, 0},             // mesure de batterie câblée
  {"bloc", 1200, 300, 5000, 0},    // ms sans mouvement = moteur bloqué
  {"auto", 0, 0, 1, 0},            // chercher le zéro tout seul au démarrage
  {"reflexe", 1, 0, 1, 0},         // réflexes sans l'appli (se tourner vers la zone touchée…)
  {"zlInv", 1, 0, 1, 0},           // inverser les sorties du 74HC595 (1 = LED en + commun)
};
const int NB_REG = sizeof(REG) / sizeof(REG[0]);
Preferences prefs;

Reglage *trouverReglage(const String &nom) {
  for (int i = 0; i < NB_REG; i++) if (nom.equalsIgnoreCase(REG[i].nom)) return &REG[i];
  return nullptr;
}
int reg(const char *nom) { Reglage *r = trouverReglage(String(nom)); return r ? r->val : 0; }
void chargerReglages() {
  prefs.begin("belze2", true);
  for (int i = 0; i < NB_REG; i++) REG[i].val = prefs.getInt(REG[i].nom, REG[i].defaut);
  prefs.end();
}
void ecrireReglage(Reglage *r) { prefs.begin("belze2", false); prefs.putInt(r->nom, r->val); prefs.end(); }
void reglagesUsine() {
  prefs.begin("belze2", false);
  for (int i = 0; i < NB_REG; i++) { prefs.remove(REG[i].nom); REG[i].val = REG[i].defaut; }
  prefs.remove("panPos"); prefs.remove("incDeg");
  prefs.end();
}

// ---------- Bluetooth (UART Nordic) ----------
#define UART_SERVICE "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define UART_RX      "6e400002-b5a3-f393-e0a9-e50e24dcca9e"   // téléphone → corps
#define UART_TX      "6e400003-b5a3-f393-e0a9-e50e24dcca9e"   // corps → téléphone
NimBLEServer *serveur = nullptr;
NimBLECharacteristic *txChar = nullptr;
volatile bool connecte = false;
bool etaitConnecte = false;
unsigned long dernierContactAppli = 0;
struct Ligne { char txt[300]; };
QueueHandle_t fileCommandes;
String entree = "";

void envoyer(const String &msg) {
  Serial.println("> " + msg);
  if (!connecte || !txChar) return;
  String m = msg + "\n";
  for (unsigned i = 0; i < m.length(); i += 20) {     // morceaux de 20 octets : marche avec tous les téléphones
    String part = m.substring(i, min((unsigned)m.length(), i + 20));
    txChar->setValue((uint8_t *)part.c_str(), part.length());
    txChar->notify();
    delay(3);
  }
}
class RappelsServeur : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *s, NimBLEConnInfo &info) override { connecte = true; }
  void onDisconnect(NimBLEServer *s, NimBLEConnInfo &info, int raison) override { connecte = false; }
};
class RappelsReception : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *c, NimBLEConnInfo &info) override {
    std::string brut = c->getValue();
    String v = String(brut.c_str());
    for (unsigned i = 0; i < v.length(); i++) {
      char ch = v[i];
      if (ch == '\n' || ch == '\r') {
        entree.trim();
        if (entree.length()) { Ligne l; strncpy(l.txt, entree.c_str(), sizeof(l.txt) - 1); l.txt[sizeof(l.txt) - 1] = 0; xQueueSend(fileCommandes, &l, 0); }
        entree = "";
      } else if (entree.length() < 290) entree += ch;
    }
  }
};

// ---------- Moteurs (L9110S : une entrée en PWM, l'autre à 0) ----------
const int PWM_FREQ = 1000, PWM_BITS = 10, PWM_MAX = (1 << PWM_BITS) - 1;
struct Moteur { int a, b; float cible, actu; unsigned long depuis; };   // vitesses -100..100 (sens physique)
Moteur rot = {P_ROT_A, P_ROT_B, 0, 0, 0};
Moteur inc = {P_INC_A, P_INC_B, 0, 0, 0};
void piloterBroches(Moteur &m, float pct, bool inverse) {
  if (inverse) pct = -pct;
  int duty = (int)(fabsf(pct) / 100.0f * PWM_MAX);
  if (pct > 0) { ledcWrite(m.a, duty); ledcWrite(m.b, 0); }
  else if (pct < 0) { ledcWrite(m.a, 0); ledcWrite(m.b, duty); }
  else { ledcWrite(m.a, 0); ledcWrite(m.b, 0); }
}
void consigne(Moteur &m, float pct) {
  pct = constrain(pct, -100.0f, 100.0f);
  if ((pct > 0) != (m.cible > 0) || (pct == 0) != (m.cible == 0) || fabsf(pct - m.cible) > 3) m.depuis = millis();
  m.cible = pct;
}
void rampe(Moteur &m, bool inverse) {   // toutes les 10 ms : rampe douce (moins d'à-coups sur les engrenages)
  float pas = 12.0f;
  if (m.cible == 0) m.actu = 0;                       // arrêt immédiat
  else if (m.actu * m.cible < 0) m.actu = 0;          // changement de sens : on passe par zéro
  else if (m.actu < m.cible) m.actu = min(m.cible, m.actu + pas);
  else if (m.actu > m.cible) m.actu = max(m.cible, m.actu - pas);
  piloterBroches(m, m.actu, inverse);
}

// ---------- Rotation : fourche C0005 + disque à fenêtres ----------
struct Front { uint32_t t; uint8_t niveau; };
volatile Front fronts[64];
volatile uint8_t frontEcrit = 0;
uint8_t frontLu = 0;
volatile uint8_t niveauIsr = 0;
void IRAM_ATTR isrFourche() {
  uint8_t n = digitalRead(P_FOURCHE);
  if (n == niveauIsr) return;
  niveauIsr = n;
  uint8_t i = frontEcrit;
  fronts[i & 63].t = micros(); fronts[i & 63].niveau = n;
  frontEcrit = i + 1;
}
PanSuivi pan;
FiltreFourche filtre;
bool panApprox = false;         // position reprise de la mémoire (pas encore confirmée par le zéro)
unsigned long dernierFrontMs = 0, arretRotMs = 0;
enum ModeRot { R_LIBRE, R_CIBLE, R_BRUT, R_RECHERCHE };
ModeRot modeRot = R_LIBRE;
float cibleRot = 0;             // angle brut (repère du zéro)
int vitRot = 70, essaisRot = 0;
unsigned long finBrutRot = 0, posePrecedente = 0;
float phases[8]; int nbPhases = 0, phase = 0; float departRecherche = 0;
bool allerApresZero = false; float cibleApresZero = 0;
float dernierPanSauve = 1e9;

bool batCritique = false;
void arretRot(); void arretInc();
bool panValide() { return pan.connu || panApprox; }
float panBrut() { return pan.estimation(micros(), rot.actu != 0); }
float panFace() { return panBrut() - reg("panOff"); }      // angle vu par l'application (0 = face)
float normaliser(float a) { while (a > 180) a -= 360; while (a < -180) a += 360; return a; }

void arretRot() { consigne(rot, 0); modeRot = R_LIBRE; }
void lancerRecherche(bool puisAller, float cibleFace) {
  if (batCritique) { envoyer("BAT faible"); return; }
  allerApresZero = puisAller; cibleApresZero = cibleFace;
  nbPhases = 0;
  float g = panBrut();
  if (panApprox && fabsf(g) < 200) {        // on sait à peu près où est le zéro : on y va directement en le dépassant un peu
    float s = g > 0 ? 1 : -1;
    phases[nbPhases++] = -g - s * 35;
  }
  const float tours[] = {45, -45, 120, -120, 200, -200};
  for (float t : tours) phases[nbPhases++] = t;
  phase = 0; departRecherche = panBrut(); pan.connu = false; panApprox = false;
  modeRot = R_RECHERCHE; dernierFrontMs = millis();
  envoyer("ZERO recherche");
}
void allerRot(float cibleFaceDeg, int vit) {
  if (batCritique) { envoyer("BAT faible"); return; }
  float lim = reg("panLim");
  if (panValide()) cibleFaceDeg = constrain(cibleFaceDeg, -lim, lim);
  cibleRot = cibleFaceDeg + reg("panOff");
  vitRot = constrain(vit, reg("panMin"), 100);
  essaisRot = 0; modeRot = R_CIBLE; dernierFrontMs = millis();
}
void sauverPan() {
  float p = panBrut();
  if (!panValide() || fabsf(p - dernierPanSauve) < 3) return;
  prefs.begin("belze2", false); prefs.putFloat("panPos", p); prefs.end();
  dernierPanSauve = p;
}
void traiterFronts() {
  uint32_t t; int n;
  while (frontLu != frontEcrit) {
    Front f; uint8_t i = frontLu & 63;
    f.t = fronts[i].t; f.niveau = fronts[i].niveau; frontLu++;
    if (filtre.brut(f.t, f.niveau, t, n)) { pan.changement(t, n, millis() - rot.depuis > 300 && rot.actu == rot.cible); dernierFrontMs = millis(); }
  }
  if (filtre.temps(micros(), t, n)) { pan.changement(t, n, millis() - rot.depuis > 300 && rot.actu == rot.cible); dernierFrontMs = millis(); }
}
void boucleRotation() {   // toutes les 10 ms
  traiterFronts();
  unsigned long now = millis();
  // sens physique vu par le suivi
  if (rot.actu > 0) { if (pan.sens != 1) pan.oublierVitesse(); pan.sens = 1; arretRotMs = 0; }
  else if (rot.actu < 0) { if (pan.sens != -1) pan.oublierVitesse(); pan.sens = -1; arretRotMs = 0; }
  else { if (!arretRotMs) arretRotMs = now; if (now - arretRotMs > 800) pan.sens = 0; }

  // moteur qui force sans rien faire tourner
  if (rot.cible != 0 && fabsf(rot.actu) >= reg("panMin") && now - rot.depuis > 400 && now - dernierFrontMs > (unsigned long)reg("bloc")) {
    arretRot(); envoyer("BLOQUE pan");
  }
  // butées logicielles (protègent les fils qui passent dans l'axe)
  if (panValide() && modeRot != R_RECHERCHE) {
    float a = panFace(), lim = reg("panLim") + 8;
    if ((a > lim && rot.cible > 0) || (a < -lim && rot.cible < 0)) { arretRot(); envoyer("BUTEE pan"); }
  }
  switch (modeRot) {
    case R_LIBRE: break;
    case R_BRUT: if (now > finBrutRot) arretRot(); break;
    case R_RECHERCHE: {
      if (pan.zeroVu) {
        pan.zeroVu = false; consigne(rot, 0); modeRot = R_LIBRE;
        envoyer(String("ZERO ok largeur=") + String(pan.largeurZero, 1));
        dernierPanSauve = 1e9; sauverPan();
        if (allerApresZero) allerRot(cibleApresZero, 60);
        break;
      }
      if (phase >= nbPhases) { arretRot(); envoyer("ZERO echec"); break; }
      float but = departRecherche + phases[phase], e = but - panBrut();
      if (fabsf(e) < 4) { phase++; break; }
      consigne(rot, (e > 0 ? 1 : -1) * (reg("panMin") + 8));
      break;
    }
    case R_CIBLE: {
      float e = cibleRot - panBrut();
      if (fabsf(e) <= 5) {
        if (rot.cible != 0) { consigne(rot, 0); posePrecedente = now; }
        else if (now - posePrecedente > 250) {           // on laisse l'élan finir, puis on vérifie
          float e2 = cibleRot - panBrut();
          if (fabsf(e2) > 6 && essaisRot < 1) { essaisRot++; consigne(rot, (e2 > 0 ? 1 : -1) * reg("panMin")); }
          else { modeRot = R_LIBRE; envoyer(String("ARRIVE pan ") + String(panFace(), 0)); }
        }
      } else {
        float p = reg("panMin") + fabsf(e) * 1.5f;
        p = constrain(p, (float)reg("panMin"), (float)vitRot);
        consigne(rot, e > 0 ? p : -p);
      }
      break;
    }
  }
  rampe(rot, reg("panInv"));
  if (rot.actu == 0 && modeRot == R_LIBRE && now - arretRotMs > 3000) sauverPan();
}

// ---------- Inclinaison : codeur du moteur C0007 (compteur matériel PCNT) ----------
pcnt_unit_handle_t unitePcnt = nullptr;
volatile int32_t pcntCumul = 0;
const int PCNT_LIM = 20000;
static bool IRAM_ATTR pcntDebord(pcnt_unit_handle_t u, const pcnt_watch_event_data_t *e, void *ctx) {
  pcntCumul += e->watch_point_value;
  return false;
}
void initCodeur() {
  pcnt_unit_config_t uc = {};
  uc.low_limit = -PCNT_LIM; uc.high_limit = PCNT_LIM;
  pcnt_new_unit(&uc, &unitePcnt);
  pcnt_glitch_filter_config_t fc = {}; fc.max_glitch_ns = 1000;
  pcnt_unit_set_glitch_filter(unitePcnt, &fc);
  pcnt_chan_config_t ca = {}; ca.edge_gpio_num = P_COD_A; ca.level_gpio_num = P_COD_B;
  pcnt_chan_config_t cb = {}; cb.edge_gpio_num = P_COD_B; cb.level_gpio_num = P_COD_A;
  pcnt_channel_handle_t ha, hb;
  pcnt_new_channel(unitePcnt, &ca, &ha);
  pcnt_new_channel(unitePcnt, &cb, &hb);
  pcnt_channel_set_edge_action(ha, PCNT_CHANNEL_EDGE_ACTION_DECREASE, PCNT_CHANNEL_EDGE_ACTION_INCREASE);
  pcnt_channel_set_level_action(ha, PCNT_CHANNEL_LEVEL_ACTION_KEEP, PCNT_CHANNEL_LEVEL_ACTION_INVERSE);
  pcnt_channel_set_edge_action(hb, PCNT_CHANNEL_EDGE_ACTION_INCREASE, PCNT_CHANNEL_EDGE_ACTION_DECREASE);
  pcnt_channel_set_level_action(hb, PCNT_CHANNEL_LEVEL_ACTION_KEEP, PCNT_CHANNEL_LEVEL_ACTION_INVERSE);
  pcnt_unit_add_watch_point(unitePcnt, PCNT_LIM);
  pcnt_unit_add_watch_point(unitePcnt, -PCNT_LIM);
  pcnt_event_callbacks_t cbs = {}; cbs.on_reach = pcntDebord;
  pcnt_unit_register_event_callbacks(unitePcnt, &cbs, nullptr);
  pcnt_unit_enable(unitePcnt);
  pcnt_unit_clear_count(unitePcnt);
  pcnt_unit_start(unitePcnt);
}
int32_t points() { int v = 0; if (unitePcnt) pcnt_unit_get_count(unitePcnt, &v); return pcntCumul + v; }

int32_t pointsBas = 0;          // compte du codeur quand le sceau est à inclMin
bool incOk = false;             // inclinaison connue (étalonnée et position gardée)
enum ModeInc { I_LIBRE, I_CIBLE, I_BRUT };
ModeInc modeInc = I_LIBRE;
float cibleInc = 0, erreurDepart = 0; int vitInc = 70;
unsigned long finBrutInc = 0, mesureIncMs = 0, arretIncMs = 0;
int32_t pointsMesure = 0;
float dernierIncSauve = 1e9;
bool calBasFait = false; int32_t pointsCalBas = 0;

float inclK() { return reg("inclK") / 100.0f; }
float inclDeg() { float k = inclK(); if (k == 0) return 0; return reg("inclMin") + (points() - pointsBas) / k; }
void arretInc() { consigne(inc, 0); modeInc = I_LIBRE; }
void allerInc(float deg, int vit) {
  if (batCritique) { envoyer("BAT faible"); return; }
  if (!incOk) { envoyer("ERREUR incl pas etalonnee"); return; }
  cibleInc = constrain(deg, (float)reg("inclMin"), (float)reg("inclMax"));
  vitInc = constrain(vit, reg("inclMinP"), 100);
  erreurDepart = fabsf(cibleInc - inclDeg());
  modeInc = I_CIBLE; mesureIncMs = millis(); pointsMesure = points();
}
void sauverInc() {
  if (!incOk) return;
  float d = inclDeg();
  if (fabsf(d - dernierIncSauve) < 0.5f) return;
  prefs.begin("belze2", false); prefs.putFloat("incDeg", d); prefs.end();
  dernierIncSauve = d;
}
void boucleInclinaison() {   // toutes les 10 ms
  unsigned long now = millis();
  // bloqué : le moteur pousse mais le codeur ne bouge plus
  if (inc.cible != 0 && now - inc.depuis > 300 && now - mesureIncMs > 300) {
    int32_t p = points();
    if (abs(p - pointsMesure) < 3 && fabsf(inc.actu) >= reg("inclMinP")) { arretInc(); envoyer("BLOQUE incl"); }
    pointsMesure = p; mesureIncMs = now;
  }
  if (inc.cible == 0) { pointsMesure = points(); mesureIncMs = now; }
  // butées logicielles
  if (incOk && modeInc != I_LIBRE) {
    float d = inclDeg();
    if ((d > reg("inclMax") + 1.5f && inc.cible > 0) || (d < reg("inclMin") - 1.5f && inc.cible < 0)) { arretInc(); envoyer("BUTEE incl"); }
  }
  switch (modeInc) {
    case I_LIBRE: break;
    case I_BRUT: if (now > finBrutInc) arretInc(); break;
    case I_CIBLE: {
      float e = cibleInc - inclDeg();
      if (fabsf(e) > erreurDepart + 4) { arretInc(); envoyer("ERREUR incl sens"); break; }   // il part dans le mauvais sens
      if (fabsf(e) <= 0.8f) { arretInc(); envoyer(String("ARRIVE incl ") + String(inclDeg(), 1)); break; }
      float p = constrain(reg("inclMinP") + fabsf(e) * 4.0f, (float)reg("inclMinP"), (float)vitInc);
      consigne(inc, e > 0 ? p : -p);
      break;
    }
  }
  rampe(inc, reg("inclInv"));
  if (inc.actu == 0) { if (!arretIncMs) arretIncMs = now; if (now - arretIncMs > 2000) sauverInc(); } else arretIncMs = 0;
}

// ---------- Zones tactiles ----------
struct Zone { float base; bool touche; unsigned long debut, fin; int tapes; bool longEnvoye; uint16_t val; uint8_t cAppui, cRelache; };
Zone zones[5];
int derniereZoneLachee = -1; unsigned long lacheeMs = 0;
unsigned long dernierToucherMs = 0;
void initTouches() {
  for (int z = 0; z < 5; z++) {
    uint32_t s = 0;
    for (int i = 0; i < 16; i++) { s += touchRead(P_TOUCHE[z]); delay(2); }
    zones[z] = {s / 16.0f, false, 0, 0, 0, false, 0, 0, 0};
  }
}
void evenementTouche(const char *quoi, int z) { envoyer(String(quoi) + " " + (z + 1)); }
void reflexeZone(int z);
void boucleTouches() {   // toutes les 20 ms
  unsigned long now = millis();
  static const char *SEUIL_Z[5] = {"seuil1", "seuil2", "seuil3", "seuil4", "seuil5"};
  for (int z = 0; z < 5; z++) {
    Zone &Z = zones[z];
    int sz = reg(SEUIL_Z[z]);
    float seuil = (sz > 0 ? sz : reg("seuil")) / 100.0f;
    uint32_t acc = 0;
    for (int k = 0; k < 4; k++) acc += touchRead(P_TOUCHE[z]);
    uint16_t v = acc / 4;
    Z.val = v;
    bool appui = v < Z.base * (1 - seuil);
    bool relache = v > Z.base * (1 - seuil / 2);
    if (!Z.touche) {
      if (appui) {
        if (++Z.cAppui >= 2) {   // 40 ms confirmés : filtre bruit et vibrations
          Z.cAppui = 0; Z.cRelache = 0;
          Z.touche = true; Z.debut = now; Z.longEnvoye = false; dernierToucherMs = now;
          evenementTouche("TOUCHE", z);
          if (derniereZoneLachee >= 0 && derniereZoneLachee != z && now - lacheeMs < 400) envoyer(String("GLISSE ") + (derniereZoneLachee + 1) + " " + (z + 1));
          for (int o = 0; o < 5; o++) if (o != z && zones[o].touche) envoyer(String("GLISSE ") + (o + 1) + " " + (z + 1));
        }
      } else {
        Z.cAppui = 0;
        Z.base = Z.base * 0.995f + v * 0.005f;          // la valeur de repos dérive doucement (humidité, température)
      }
    } else {
      if (relache) {
        if (++Z.cRelache >= 3) {   // 60 ms confirmés : supprime le grésillement au maintien du doigt
          Z.cRelache = 0; Z.cAppui = 0;
          Z.touche = false; Z.fin = now;
          unsigned long duree = now - Z.debut;
          envoyer(String("LACHE ") + (z + 1) + " " + duree);
          derniereZoneLachee = z; lacheeMs = now;
          if (duree < 400) Z.tapes++;
        }
      } else {
        Z.cRelache = 0;
      }
    }
    if (Z.touche && !Z.longEnvoye && now - Z.debut > 800) { Z.longEnvoye = true; Z.tapes = 0; evenementTouche("LONG", z); }
    if (!Z.touche && Z.tapes > 0 && now - Z.fin > 300) {
      if (Z.tapes >= 2) evenementTouche("DOUBLE", z); else { evenementTouche("TAPE", z); reflexeZone(z); }
      Z.tapes = 0;
    }
  }
}

// ---------- Téléphone posé (TCRT5000) ----------
int telEtat = -1; unsigned long telChangeMs = 0; int telBrut = -1;
unsigned long telDepuisMs = 0;
void animationInvocation();
void animationVeille();
void boucleTelephone() {   // toutes les 20 ms
  int lu = digitalRead(P_TCRT) == LOW;   // module : sortie basse quand quelque chose est tout près
  if (reg("telInv")) lu = !lu;
  if (lu != telBrut) { telBrut = lu; telChangeMs = millis(); }
  if (telBrut != telEtat && millis() - telChangeMs > 400) {
    telEtat = telBrut; telDepuisMs = millis();
    envoyer(String("TEL ") + telEtat);
    if (telEtat) { animationInvocation(); if (incOk) allerInc(reg("inclRepos"), 50); }
    else { animationVeille(); if (incOk) allerInc(reg("inclVeille"), 40); }
  }
}

// ---------- Lumières ----------
Adafruit_NeoPixel barre(NB_LED, P_BARRE, NEO_GRB + NEO_KHZ800);
uint8_t coulR = 255, coulV = 40, coulB = 0;
String effet = "braise";
unsigned long effetDepuis = 0;
float ambR = 0, ambB = 0, ambCibleR = 0, ambCibleB = 0;
uint8_t modeZL[8] = {0};       // 0 éteinte, 1 allumée, 2 clignote vite, 3 clignote lentement, 4 éclair
unsigned long eclairZL[8] = {0};
int16_t octet595 = -1;
int progressionMaj = -1;

void ecrire595(uint8_t v) {
  uint8_t out = reg("zlInv") ? (uint8_t)(~v) : v;
  if (out == octet595) return;
  octet595 = out;
  digitalWrite(P_595_VERROU, LOW);
  shiftOut(P_595_DONNEES, P_595_HORLOGE, MSBFIRST, out);
  digitalWrite(P_595_VERROU, HIGH);
}
void effetLed(const String &e) { effet = e; effetDepuis = millis(); }
void animationInvocation() { coulR = 255; coulV = 30; coulB = 0; effetLed("invocation"); ambCibleR = 200; ambCibleB = 60; }
void animationVeille() { coulR = 255; coulV = 25; coulB = 0; effetLed("braise"); ambCibleR = 0; ambCibleB = 0; }
uint32_t couleurEchelle(float k) {
  k = constrain(k, 0.0f, 1.0f);
  float l = reg("lum") / 255.0f;
  return barre.Color(coulR * k * l, coulV * k * l, coulB * k * l);
}
void boucleLumieres() {   // toutes les 20 ms
  unsigned long now = millis(), t = now - effetDepuis;
  float tt = t / 1000.0f;
  if (progressionMaj >= 0) {                         // mise à jour : la barre se remplit en violet
    float l = reg("lum") / 255.0f;
    for (int i = 0; i < NB_LED; i++) barre.setPixelColor(i, (i + 1) * 100 / NB_LED <= progressionMaj ? barre.Color(160 * l, 0, 255 * l) : barre.Color(10 * l, 0, 20 * l));
  } else if (effet == "eteint") barre.clear();
  else if (effet == "fixe") for (int i = 0; i < NB_LED; i++) barre.setPixelColor(i, couleurEchelle(1));
  else if (effet == "respire") { float k = 0.25f + 0.75f * (0.5f + 0.5f * sinf(tt * 2.2f)); for (int i = 0; i < NB_LED; i++) barre.setPixelColor(i, couleurEchelle(k)); }
  else if (effet == "clignote" || effet == "flamme") { float k = 0.55f + 0.45f * (0.5f + 0.5f * sinf(tt * 2.0f)); for (int i = 0; i < NB_LED; i++) barre.setPixelColor(i, couleurEchelle(k)); }
  else if (effet == "charge") for (int i = 0; i < NB_LED; i++) { int p = (t / 90) % NB_LED; int d = (i - p + NB_LED) % NB_LED; barre.setPixelColor(i, couleurEchelle(d == 0 ? 1 : d == NB_LED - 1 ? 0.35f : 0.05f)); }
  else if (effet == "braise") { float k = 0.30f + 0.25f * (0.5f + 0.5f * sinf(tt * 1.1f)); for (int i = 0; i < NB_LED; i++) barre.setPixelColor(i, couleurEchelle(k)); }
  else if (effet == "invocation") {                 // la lueur monte d'un bout à l'autre, puis vacille
    float avance = tt / 1.6f * NB_LED;
    for (int i = 0; i < NB_LED; i++) barre.setPixelColor(i, couleurEchelle(i < avance ? (0.6f + 0.4f * random(0, 100) / 100.0f) : 0.02f));
    if (tt > 3.0f) effetLed("flamme");
  } else if (effet == "arcenciel") for (int i = 0; i < NB_LED; i++) { uint32_t c = barre.ColorHSV((uint16_t)(t * 20 + i * 8192)); float l = reg("lum") / 255.0f; barre.setPixelColor(i, barre.Color(((c >> 16) & 255) * l, ((c >> 8) & 255) * l, (c & 255) * l)); }
  barre.show();
  // ambiance : fondu doux
  ambR += (ambCibleR - ambR) * 0.08f; ambB += (ambCibleB - ambB) * 0.08f;
  ledcWrite(P_AMB_ROUGE, (int)ambR * 4); ledcWrite(P_AMB_BLEU, (int)ambB * 4);
  // petites LED (74HC595) : zones 1 à 5 = bits 0 à 4, décor = bits 5 à 7
  static const uint8_t BIT_ZL[8] = {1, 4, 2, 3, 0, 5, 6, 7};
  uint8_t v = 0;
  for (int i = 0; i < 8; i++) {
    bool on = false;
    switch (modeZL[i]) {
      case 1: on = true; break;
      case 2: on = (now / 120) % 2; break;
      case 3: on = (now / 500) % 2; break;
    }
    if (now < eclairZL[i]) on = !on;               // éclair bref (zone touchée…)
    if (i < 5 && zones[i].touche) on = true;       // une zone touchée s'allume tant qu'on appuie
    if (on) v |= 1 << BIT_ZL[i];
  }
  ecrire595(v);
}

// ---------- Batterie ----------
float tensionBat = 0; int pctBat = -1;
unsigned long batFaibleMs = 0;
const float T[] = {6.40, 6.70, 7.00, 7.20, 7.40, 7.60, 7.80, 8.00, 8.20, 8.40};
const int P[] = {0, 5, 12, 22, 38, 55, 70, 82, 93, 100};
void lireBatterie() {
  if (!reg("bat")) { tensionBat = 0; pctBat = -1; batCritique = false; return; }
  uint32_t s = 0;
  for (int i = 0; i < 16; i++) s += analogReadMilliVolts(P_BATTERIE);
  float v = s / 16.0f / 1000.0f * reg("pont") / 1000.0f;
  tensionBat = tensionBat == 0 ? v : tensionBat * 0.7f + v * 0.3f;
  if (tensionBat < 1.0f) { pctBat = -1; batCritique = false; return; }          // rien de branché
  if (tensionBat <= T[0]) pctBat = 0;
  else if (tensionBat >= T[9]) pctBat = 100;
  else for (int i = 0; i < 9; i++) if (tensionBat < T[i + 1]) { pctBat = P[i] + (P[i + 1] - P[i]) * (tensionBat - T[i]) / (T[i + 1] - T[i]); break; }
  if (tensionBat > 3.0f && tensionBat < 6.5f) {
    batCritique = true; arretRot(); arretInc();
    if (millis() - batFaibleMs > 60000) { batFaibleMs = millis(); envoyer("BAT faible"); }
  } else if (tensionBat >= 6.8f) {
    batCritique = false;
  }
}

// ---------- Sommeil profond (réveil par une zone tactile) ----------
void dormir() {
  envoyer("DODO");
  sauverPan(); sauverInc();
  barre.clear(); barre.show(); ecrire595(0); ledcWrite(P_AMB_ROUGE, 0); ledcWrite(P_AMB_BLEU, 0);
  piloterBroches(rot, 0, false); piloterBroches(inc, 0, false);
  float minBase = 1e9;
  for (int z = 0; z < 5; z++) if (zones[z].base > 10.0f && zones[z].base < minBase) minBase = zones[z].base;
  if (minBase < 1e8) {
    // Sur ESP32, un seul seuil tactile global est mémorisé pour le réveil : on prend la base valide la plus basse
    uint16_t seuilCommun = (uint16_t)max(5.0f, minBase * (1.0f - reg("seuil") / 100.0f));
    for (int z = 0; z < 5; z++) if (zones[z].base > 10.0f) touchSleepWakeUpEnable(P_TOUCHE[z], seuilCommun);
  }
  delay(100);
  esp_deep_sleep_start();
}

// ---------- Wi-Fi et mise à jour ----------
String hexVersTexte(const String &h) {
  String s;
  for (unsigned i = 0; i + 1 < h.length(); i += 2) s += (char)strtol(h.substring(i, i + 2).c_str(), nullptr, 16);
  return s;
}
bool connecterWifi(String &raison) {
  prefs.begin("belze2", true);
  String ssid = prefs.getString("wifiNom", ""), mdp = prefs.getString("wifiMdp", "");
  prefs.end();
  if (!ssid.length()) { raison = "pas de wifi enregistre"; return false; }
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid.c_str(), mdp.c_str());
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 20000) { delay(200); }
  if (WiFi.status() != WL_CONNECTED) {
    raison = WiFi.status() == WL_NO_SSID_AVAIL ? "reseau introuvable" : WiFi.status() == WL_CONNECT_FAILED ? "mot de passe refuse" : "pas de reponse";
    WiFi.disconnect(true); WiFi.mode(WIFI_OFF);
    return false;
  }
  return true;
}
void couperWifi() { WiFi.disconnect(true); WiFi.mode(WIFI_OFF); }
const char *URL_MAJ = "https://belzebuth.vercel.app/flash/belze-corps-ota.bin";
bool adresseAutorisee(const String &u) {
  return u.startsWith("https://belzebuth.vercel.app/") || u.startsWith("https://louis-robot.vercel.app/");
}
void miseAJour(const String &md5, String url) {
  if (!url.length()) url = URL_MAJ;
  if (!adresseAutorisee(url)) { envoyer("MAJ echec adresse refusee"); return; }
  if (md5.length() != 32) { envoyer("MAJ echec empreinte manquante"); return; }
  arretRot(); arretInc(); rampe(rot, false); rampe(inc, false);
  progressionMaj = 0; boucleLumieres();
  envoyer("MAJ wifi");
  String raison;
  if (!connecterWifi(raison)) { progressionMaj = -1; envoyer("MAJ echec wifi " + raison); return; }
  envoyer("MAJ telechargement");
  WiFiClientSecure client; client.setInsecure();    // l'empreinte MD5 (donnée par l'appli) garantit le fichier
  HTTPClient http;
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  http.setTimeout(15000);
  if (!http.begin(client, url)) { progressionMaj = -1; couperWifi(); envoyer("MAJ echec adresse"); return; }
  int code = http.GET();
  if (code != 200) { http.end(); progressionMaj = -1; couperWifi(); envoyer(String("MAJ echec serveur ") + code); return; }
  int taille = http.getSize();
  if (taille <= 0 || !Update.begin(taille)) { http.end(); progressionMaj = -1; couperWifi(); envoyer("MAJ echec place"); return; }
  Update.setMD5(md5.c_str());
  WiFiClient *flux = http.getStreamPtr();
  static uint8_t tampon[2048];
  int recu = 0, dernierPct = -1; unsigned long calme = millis();
  while (recu < taille) {
    size_t dispo = flux->available();
    if (dispo) {
      int n = flux->readBytes(tampon, min(dispo, sizeof(tampon)));
      if (n > 0) { if (Update.write(tampon, n) != (size_t)n) break; recu += n; calme = millis(); }
      int pct = (long)recu * 100 / taille;
      if (pct / 5 != dernierPct / 5) { dernierPct = pct; progressionMaj = pct; boucleLumieres(); envoyer(String("MAJ ") + pct + "%"); }
    } else if (!http.connected() || millis() - calme > 20000) break;
    else delay(2);
  }
  http.end();
  if (recu < taille) { Update.abort(); progressionMaj = -1; couperWifi(); envoyer("MAJ echec coupure"); return; }
  if (!Update.end(true)) { progressionMaj = -1; couperWifi(); envoyer(String("MAJ echec ") + Update.errorString()); return; }
  couperWifi();
  envoyer("MAJ ok");
  sauverPan(); sauverInc();
  delay(800);
  ESP.restart();
}

// ---------- Gestes ----------
struct Pas { char quoi; float val; int ms; };   // 'P' décalage pan depuis le départ, 'I' décalage inclinaison depuis le départ, 'L' effet
Pas geste[12]; int nbGeste = 0, iGeste = 0;
unsigned long gesteMs = 0, gesteDebutPas = 0;
bool gesteAttenteMoteur = false, gestePanOk = false, gesteIncOk = false;
float gestePan0 = 0, gesteInc0 = 0;
void lancerGeste(const String &nom) {
  if (batCritique) { envoyer("BAT faible"); return; }
  nbGeste = 0; iGeste = 0; gesteMs = 0; gesteDebutPas = 0; gesteAttenteMoteur = false;
  gestePanOk = panValide(); gestePan0 = gestePanOk ? panFace() : 0;
  gesteIncOk = incOk; gesteInc0 = gesteIncOk ? inclDeg() : 0;
  auto ajoute = [](char q, float v, int ms) { if (nbGeste < 12) geste[nbGeste++] = {q, v, ms}; };
  if (nom == "oui") { ajoute('I', 8, 900); ajoute('I', 0, 900); ajoute('I', 8, 900); ajoute('I', 0, 900); }
  else if (nom == "non") { ajoute('P', 20, 1200); ajoute('P', -20, 1500); ajoute('P', 20, 1500); ajoute('P', 0, 1200); }
  else if (nom == "danse") { ajoute('L', 1, 0); ajoute('P', 30, 1200); ajoute('I', 6, 800); ajoute('P', -30, 1600); ajoute('I', 0, 800); ajoute('P', 30, 1600); ajoute('P', 0, 1200); }
  else if (nom == "boude") { ajoute('P', 120, 2200); ajoute('I', -20, 1600); }
  else if (nom == "reveil") { ajoute('I', 15, 1400); ajoute('P', 15, 1100); ajoute('P', -15, 1400); ajoute('P', 0, 1100); }
  else if (nom == "colere") { ajoute('L', 2, 0); ajoute('P', 12, 900); ajoute('P', -12, 1100); ajoute('P', 12, 1100); ajoute('P', 0, 900); }
  else if (nom == "rire") { ajoute('I', 5, 700); ajoute('I', 0, 700); ajoute('I', 5, 700); ajoute('I', 0, 700); ajoute('I', 5, 700); ajoute('I', 0, 700); }
  else if (nom == "cherche") { ajoute('P', 60, 2000); ajoute('P', -60, 3000); ajoute('P', 0, 2000); }
  else { envoyer("ERREUR geste inconnu"); return; }
}
void boucleGeste() {
  if (iGeste >= nbGeste) return;
  unsigned long now = millis();
  if (iGeste > 0) {
    bool moteursLibres = gesteAttenteMoteur && (now - gesteDebutPas > 120) && modeRot == R_LIBRE && modeInc == I_LIBRE;
    if (!moteursLibres && now < gesteMs) return;
  }
  Pas &p = geste[iGeste++];
  gesteDebutPas = now; gesteAttenteMoteur = false;
  if (p.quoi == 'P' && gestePanOk) { allerRot(gestePan0 + p.val, 80); gesteAttenteMoteur = true; }
  else if (p.quoi == 'P') { modeRot = R_BRUT; consigne(rot, p.val > 0 ? 60 : -60); finBrutRot = now + min(p.ms / 2, 400); gesteAttenteMoteur = true; }
  else if (p.quoi == 'I' && gesteIncOk) { allerInc(gesteInc0 + p.val, 80); gesteAttenteMoteur = true; }
  else if (p.quoi == 'L' && p.val == 1) effetLed("arcenciel");
  else if (p.quoi == 'L' && p.val == 2) { coulR = 255; coulV = 0; coulB = 0; effetLed("clignote"); }
  gesteMs = now + p.ms;
  if (iGeste >= nbGeste) envoyer("GESTE fini");
}

// ---------- Réflexes sans l'application ----------
bool appliPresente() { return connecte; }
static const uint8_t POS_ZONE[5] = {0, 1, 2, 4, 3};   // ordre physique autour du socle : ᛏ(1), ᛋ(2), ᛉ(3), ᛇ(5), ᚠ(4)
static const uint8_t COUL_ZONE[5][3] = {
  {255, 255, 255}, // 1 ᛏ Flèche = blanc
  {30, 130, 255},  // 2 ᛋ Éclair = bleu
  {255, 20, 0},    // 3 ᛉ Fourche = rouge
  {255, 110, 0},   // 4 ᚠ F = orange
  {30, 230, 60}    // 5 ᛇ Double crochet = vert
};
float angleZone(int z) { return normaliser(reg("zone1") + POS_ZONE[z] * reg("zonePas")); }
void reflexeZone(int z) {
  eclairZL[z] = millis() + 150;
  coulR = COUL_ZONE[z][0]; coulV = COUL_ZONE[z][1]; coulB = COUL_ZONE[z][2]; effetLed("fixe");
  if (appliPresente() || !reg("reflexe")) return;    // avec l'appli, c'est elle qui décide
  if (panValide()) allerRot(angleZone(z), 70);
}

// ---------- Commandes ----------
bool diag = false;
String reglagesTexte() {
  String s = String("CFG v=") + VERSION;
  for (int i = 0; i < NB_REG; i++) s += String(" ") + REG[i].nom + "=" + REG[i].val;
  return s;
}
String etatTexte() {
  String s = "ETAT bat=" + String(tensionBat, 2) + " pct=" + pctBat;
  s += " pan=" + (panValide() ? String(panFace(), 0) : String("?"));
  s += " incl=" + (incOk ? String(inclDeg(), 1) : String("?"));
  s += " tel=" + String(telEtat < 0 ? 0 : telEtat);
  String z = ""; for (int i = 0; i < 5; i++) z += zones[i].touche ? '1' : '0';
  s += " z=" + z;
  s += " mvt=" + String(rot.actu != 0 || inc.actu != 0 ? 1 : 0);
  s += " zero=" + String(pan.connu ? 1 : panApprox ? 2 : 0);
  s += " cal=" + String(incOk ? 1 : 0);
  return s;
}
void executer(String c) {
  c.trim();
  dernierContactAppli = millis();
  int sp = c.indexOf(' ');
  String cmd = sp < 0 ? c : c.substring(0, sp), arg = sp < 0 ? "" : c.substring(sp + 1);
  cmd.toUpperCase(); arg.trim();
  float a1 = arg.toFloat(); int sp2 = arg.indexOf(' ');
  float a2 = sp2 < 0 ? 0 : arg.substring(sp2 + 1).toFloat();
  bool a2Donne = sp2 >= 0;

  if (cmd == "PING") envoyer("PONG");
  else if (cmd == "ST") { arretRot(); arretInc(); nbGeste = 0; }
  else if (cmd == "PAN") {
    if (!panValide()) { if (reg("auto")) lancerRecherche(true, a1); else envoyer("ERREUR pan zero inconnu"); }
    else allerRot(a1, a2Donne ? (int)a2 : reg("panVit"));
  }
  else if (cmd == "TOURNE") {
    float d = constrain(a1, -360.0f, 360.0f);
    if (!panValide()) d = constrain(d, -90.0f, 90.0f);    // sans repère : petits pas seulement
    float depart = panValide() ? panFace() : panBrut() - reg("panOff");
    allerRot(depart + d, a2Donne ? (int)a2 : reg("panVit"));
  }
  else if (cmd == "VERS") {
    int z = (int)a1 - 1;
    if (z < 0 || z > 4) envoyer("ERREUR zone");
    else if (!panValide()) envoyer("ERREUR pan zero inconnu");
    else allerRot(angleZone(z), a2Donne ? (int)a2 : reg("panVit"));
  }
  else if (cmd == "INCL") allerInc(a1, a2Donne ? (int)a2 : reg("inclVit"));
  else if (cmd == "GESTE") lancerGeste(arg);
  else if (cmd == "DA") lancerGeste("danse");
  else if (cmd == "MP") { if (batCritique) { envoyer("BAT faible"); return; } modeRot = R_BRUT; consigne(rot, constrain(a1, -100.0f, 100.0f)); finBrutRot = millis() + constrain((int)a2, 50, 1500); dernierFrontMs = millis(); }
  else if (cmd == "MI") {
    if (batCritique) { envoyer("BAT faible"); return; }
    float p = constrain(a1, -100.0f, 100.0f);
    if (incOk && ((p > 0 && inclDeg() >= reg("inclMax") + 1) || (p < 0 && inclDeg() <= reg("inclMin") - 1))) { envoyer("BUTEE incl"); return; }
    modeInc = I_BRUT; consigne(inc, p); finBrutInc = millis() + constrain((int)a2, 50, 800);
  }
  else if (cmd == "ZERO") lancerRecherche(false, 0);
  else if (cmd == "CAL") {
    String q = arg; q.toUpperCase();
    if (q == "BAS") { pointsCalBas = points(); calBasFait = true; envoyer("CAL bas ok"); }
    else if (q == "DROIT") {
      if (!calBasFait) { envoyer("CAL erreur faire bas d abord"); return; }
      int32_t d = points() - pointsCalBas;
      if (abs(d) < 20) { envoyer(String("CAL erreur codeur muet ") + d); return; }
      float k = d / (0.0f - reg("inclMin"));               // points par degré (signé)
      Reglage *r = trouverReglage("inclK"); r->val = (int)lroundf(k * 100); ecrireReglage(r);
      pointsBas = pointsCalBas; incOk = true; dernierIncSauve = 1e9; sauverInc();
      envoyer(String("CAL droit ok k=") + String(k, 2) + " points=" + d);
    }
    else if (q == "FACE") {
      if (!pan.connu) { envoyer("CAL erreur faire ZERO d abord"); return; }
      Reglage *r = trouverReglage("panOff"); r->val = (int)lroundf(panBrut()); ecrireReglage(r);
      envoyer(String("CAL face ok panOff=") + r->val);
    }
    else if (q == "TOUCH") { initTouches(); envoyer("CAL touch ok"); }
    else if (q == "ANNULE") { calBasFait = false; envoyer("CAL annule"); }
    else envoyer("ERREUR cal");
  }
  else if (cmd == "LED") {
    int r, g, b;
    if (sscanf(arg.c_str(), "%d %d %d", &r, &g, &b) == 3) { coulR = constrain(r, 0, 255); coulV = constrain(g, 0, 255); coulB = constrain(b, 0, 255); if (effet == "eteint" || effet == "braise") effetLed("fixe"); }
  }
  else if (cmd == "LEDFX") effetLed(arg);
  else if (cmd == "AMB") { int r = 0, b = 0; sscanf(arg.c_str(), "%d %d", &r, &b); ambCibleR = constrain(r, 0, 255); ambCibleB = constrain(b, 0, 255); }
  else if (cmd == "ZL") {
    int n = (int)a1, m = (int)a2;
    if (n == 0) for (int i = 0; i < 8; i++) modeZL[i] = m;
    else if (n >= 1 && n <= 8) { if (m == 4) eclairZL[n - 1] = millis() + 200; else modeZL[n - 1] = m; }
  }
  else if (cmd == "LUM") { Reglage *r = trouverReglage("lum"); r->val = constrain((int)a1, 0, 255); ecrireReglage(r); }
  else if (cmd == "CFG?") envoyer(reglagesTexte());
  else if (cmd == "CFG") {
    if (arg.equalsIgnoreCase("reset")) { reglagesUsine(); incOk = false; pan.connu = false; panApprox = false; envoyer("CFG remis a zero"); envoyer(reglagesTexte()); return; }
    if (arg == "?" || !arg.length()) { envoyer(reglagesTexte()); return; }
    String k = sp2 < 0 ? arg : arg.substring(0, sp2);
    Reglage *r = trouverReglage(k);
    if (!r) { envoyer("ERREUR cfg inconnu " + k); return; }
    r->val = constrain((int)lroundf(a2), r->mini, r->maxi); ecrireReglage(r);
    if (k.equalsIgnoreCase("inclK") || k.equalsIgnoreCase("inclMin")) incOk = false;
    envoyer(String("CFG ") + r->nom + "=" + r->val);
  }
  else if (cmd == "DIAG") diag = a1 != 0;
  else if (cmd == "ETAT?") envoyer(etatTexte());
  else if (cmd == "WIFI?") {
    prefs.begin("belze2", true); String n = prefs.getString("wifiNom", ""); prefs.end();
    envoyer(n.length() ? "WIFI enregistre " + n : "WIFI aucun");
  }
  else if (cmd == "WIFI") {
    String q = arg; q.toUpperCase();
    if (q == "EFFACE") { prefs.begin("belze2", false); prefs.remove("wifiNom"); prefs.remove("wifiMdp"); prefs.end(); envoyer("WIFI efface"); }
    else if (q == "TEST") {
      String raison;
      envoyer("WIFI essai");
      if (connecterWifi(raison)) { envoyer("WIFI connecte ip=" + WiFi.localIP().toString() + " force=" + WiFi.RSSI()); couperWifi(); }
      else envoyer("WIFI echec " + raison);
    } else {
      // WIFI <nom en hexadécimal> <mot de passe en hexadécimal> : accents, espaces et symboles passent sans souci
      String nom = hexVersTexte(sp2 < 0 ? arg : arg.substring(0, sp2)), mdp = sp2 < 0 ? "" : hexVersTexte(arg.substring(sp2 + 1));
      if (!nom.length() || nom.length() > 32 || mdp.length() > 63) { envoyer("WIFI erreur"); return; }
      prefs.begin("belze2", false); prefs.putString("wifiNom", nom); prefs.putString("wifiMdp", mdp); prefs.end();
      envoyer("WIFI enregistre " + nom);
    }
  }
  else if (cmd == "MAJ") {
    String md5 = sp2 < 0 ? arg : arg.substring(0, sp2), url = sp2 < 0 ? "" : arg.substring(sp2 + 1);
    md5.toLowerCase(); url.trim();
    miseAJour(md5, url);
  }
  else if (cmd == "REDEMARRE") { sauverPan(); sauverInc(); envoyer("REDEMARRE"); delay(300); ESP.restart(); }
  // anciennes commandes du corps à roues : sans objet ici (la prison ne roule pas)
  else if (cmd == "AV" || cmd == "AR" || cmd == "M" || cmd == "LIGNE" || cmd == "TETE") envoyer("ERREUR pas de roues");
  else if (cmd == "TG") { if (panValide()) allerRot(panFace() + 45, reg("panVit")); }
  else if (cmd == "TD") { if (panValide()) allerRot(panFace() - 45, reg("panVit")); }
  else envoyer("ERREUR inconnu " + cmd);
}

// ---------- Démarrage ----------
RTC_DATA_ATTR int reveils = 0;
void setup() {
  Serial.begin(115200);
  chargerReglages();
  // sorties
  ledcAttach(P_ROT_A, PWM_FREQ, PWM_BITS); ledcAttach(P_ROT_B, PWM_FREQ, PWM_BITS);
  ledcAttach(P_INC_A, PWM_FREQ, PWM_BITS); ledcAttach(P_INC_B, PWM_FREQ, PWM_BITS);
  ledcAttach(P_AMB_ROUGE, 5000, 10); ledcAttach(P_AMB_BLEU, 5000, 10);
  piloterBroches(rot, 0, false); piloterBroches(inc, 0, false);
  pinMode(P_595_HORLOGE, OUTPUT); pinMode(P_595_DONNEES, OUTPUT); pinMode(P_595_VERROU, OUTPUT);
  ecrire595(0);
  barre.begin(); barre.clear(); barre.show();
  // entrées
  pinMode(P_TCRT, INPUT_PULLUP);
  pinMode(P_FOURCHE, INPUT); pinMode(P_ZERO_INC, INPUT);
  analogSetPinAttenuation(P_BATTERIE, ADC_11db);
  niveauIsr = digitalRead(P_FOURCHE);
  attachInterrupt(digitalPinToInterrupt(P_FOURCHE), isrFourche, CHANGE);
  initCodeur();
  initTouches();
  // positions gardées
  prefs.begin("belze2", true);
  bool aPan = prefs.isKey("panPos"), aInc = prefs.isKey("incDeg");
  float pp = prefs.getFloat("panPos", 0), id = prefs.getFloat("incDeg", 0);
  prefs.end();
  if (aPan) { pan.pos = pp; panApprox = true; dernierPanSauve = pp; }
  if (aInc && reg("inclK") != 0) { pointsBas = (int32_t)lroundf(-(id - reg("inclMin")) * inclK()); incOk = true; dernierIncSauve = id; }
  // Bluetooth
  fileCommandes = xQueueCreate(12, sizeof(Ligne));
  NimBLEDevice::init("Belze-Corps");
  NimBLEDevice::setMTU(185);
  serveur = NimBLEDevice::createServer();
  serveur->setCallbacks(new RappelsServeur());
  serveur->advertiseOnDisconnect(true);                 // se remontre tout seul après une déconnexion
  NimBLEService *svc = serveur->createService(UART_SERVICE);
  txChar = svc->createCharacteristic(UART_TX, NIMBLE_PROPERTY::NOTIFY);
  NimBLECharacteristic *rx = svc->createCharacteristic(UART_RX, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR);
  rx->setCallbacks(new RappelsReception());
  svc->start();
  NimBLEAdvertising *pub = NimBLEDevice::getAdvertising();
  pub->setName("Belze-Corps");
  pub->addServiceUUID(UART_SERVICE);
  pub->enableScanResponse(true);
  pub->start();
  animationVeille();
  if (esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_TOUCHPAD) { reveils++; animationInvocation(); }
  Serial.println(String("Belze-Corps ") + VERSION + " pret");
  if (reg("auto") && !pan.connu) lancerRecherche(false, 0);
}

// ---------- Boucle ----------
unsigned long t10 = 0, t20 = 0, t200 = 0, t2000 = 0;
void loop() {
  unsigned long now = millis();
  Ligne l;
  while (xQueueReceive(fileCommandes, &l, 0) == pdTRUE) executer(String(l.txt));
  if (connecte && !etaitConnecte) { etaitConnecte = true; dernierContactAppli = now; envoyer(String("BONJOUR ") + VERSION + " corps=prison"); envoyer(reglagesTexte()); envoyer(etatTexte()); }
  if (!connecte && etaitConnecte) {
    etaitConnecte = false; arretRot(); arretInc(); nbGeste = 0;   // téléphone perdu : on s'arrête
    animationVeille();
    delay(200); NimBLEDevice::getAdvertising()->start();
  }
  if (now - t10 >= 10) { t10 = now; boucleRotation(); boucleInclinaison(); boucleGeste(); }
  if (now - t20 >= 20) { t20 = now; boucleTouches(); boucleTelephone(); boucleLumieres(); }
  if (diag && now - t200 >= 200) {
    t200 = now;
    String z = ""; for (int i = 0; i < 5; i++) z += String(i ? "," : "") + zones[i].val + "/" + (int)zones[i].base;
    envoyer(String("DIAG f=") + digitalRead(P_FOURCHE) + " fronts=" + pan.changements + " pan=" + String(panBrut(), 1) + " zero=" + pan.connu +
            " cod=" + points() + " c12=" + digitalRead(P_ZERO_INC) + " tcrt=" + digitalRead(P_TCRT) + " t=" + z);
  }
  if (now - t2000 >= 2000) {
    t2000 = now; lireBatterie();
    if (connecte) envoyer(etatTexte());
    int dodo = reg("dodo");
    if (dodo > 0 && !connecte && telEtat != 1 && now - dernierToucherMs > (unsigned long)dodo * 60000UL && now - dernierContactAppli > (unsigned long)dodo * 60000UL && rot.actu == 0 && inc.actu == 0) dormir();
  }
  delay(1);
}
