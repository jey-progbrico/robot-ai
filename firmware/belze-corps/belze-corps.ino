// =====================================================================
//  Belzé — programme du corps (ESP32 DevKit V1)
//  Moteurs N20 6 V via L9110S, 2 capteurs de bord TCRT5000, 8 LED WS2812B,
//  mesure de la batterie (option), servo de tête (option).
//  Liaison avec le téléphone : Bluetooth basse consommation, service UART Nordic.
//  Licence MIT © SOBRIK — dépôt jey-progbrico/robot-ai
// =====================================================================
//  Câblage (manuel V5.1, page 9) :
//    L9110S  A-1A → GPIO 25   A-1B → GPIO 26   (moteur GAUCHE)
//            B-1A → GPIO 27   B-1B → GPIO 14   (moteur DROIT)
//            VCC  → +7,4 V après l'interrupteur, GND → masse commune
//    WS2812B DIN  → GPIO 13 (résistance 330 Ω), 5V → step-down 5 V
//    TCRT5000 DO gauche → GPIO 32, DO droite → GPIO 33, VCC → 3V3 (PAS le 5 V)
//    Batterie (option) : +7,4 V → 100 kΩ → GPIO 34 → 47 kΩ → GND
//    Servo de tête (option) : signal → GPIO 18
// =====================================================================
//  Commandes reçues (une par ligne) :
//    AV/AR/TG/TD <ms>       avancer, reculer, tourner (compatibilité)
//    ST                     stop
//    DA                     petite danse
//    M <g> <d> [ms]         vitesse de chaque moteur de -100 à 100 (ms : durée, 400 par défaut)
//    LED <r> <g> <b>        couleur fixe des LED (0-255)
//    LEDFX <nom>            effet : eteint, fixe, respire, arcenciel, clignote, charge
//    TETE <angle>           servo de tête (si activé), 0-180
//    CFG <clé> <valeur>     réglage enregistré (voir REGLAGES plus bas)
//    CFG?                   renvoie tous les réglages
//    LIGNE <1|0>            suivre une ligne noire sur fond clair avec les 2 capteurs du dessous (2 min max)
//    PING                   répond PONG
//  Messages envoyés :
//    BONJOUR <version>      à la connexion
//    ETAT bat=<V> pct=<%> bordG=<0|1> bordD=<0|1> mvt=<0|1>   toutes les 2 s
//    BORD G|D|GD            le vide est détecté devant (le robot s'est arrêté et a reculé)
//    LIGNE on|off|fin       mode suivi de ligne
//    CFG <clé>=<valeur> ...
// =====================================================================

#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <Preferences.h>
#include <Adafruit_NeoPixel.h>

#define VERSION "1.1.0"

// ---------- Broches ----------
const int PIN_A1 = 25, PIN_A2 = 26;   // moteur gauche
const int PIN_B1 = 27, PIN_B2 = 14;   // moteur droit
const int PIN_LED = 13, NB_LED = 8;
const int PIN_BORD_G = 32, PIN_BORD_D = 33;
const int PIN_BAT = 34;
const int PIN_SERVO = 18;

// ---------- Réglages (enregistrés dans la mémoire de l'ESP32) ----------
struct Reglages {
  int maxPct = 75;        // limite moteurs : N20 6 V sur 7,4-8,4 V → 75 % au plus
  int vitesse = 70;       // vitesse des commandes AV/AR/TG/TD, en % de maxPct
  bool invG = false;      // moteur gauche câblé à l'envers
  bool invD = false;      // moteur droit câblé à l'envers
  int trimG = 0;          // correction si le robot tire d'un côté (-20 à 20 %)
  int trimD = 0;
  bool bord = true;       // arrêt au bord de la table
  bool bordInv = false;   // capteurs qui donnent 0 au-dessus du vide (au lieu de 1)
  int lum = 60;           // luminosité des LED (0-255)
  bool servo = false;     // servo de tête présent
  float pont = 3.128f;    // rapport du pont diviseur (100k + 47k) / 47k
  bool bat = true;        // mesure de batterie câblée
} R;
Preferences prefs;

void chargerReglages() {
  prefs.begin("belze", true);
  R.maxPct = prefs.getInt("max", R.maxPct);
  R.vitesse = prefs.getInt("vit", R.vitesse);
  R.invG = prefs.getBool("invG", R.invG);
  R.invD = prefs.getBool("invD", R.invD);
  R.trimG = prefs.getInt("trimG", R.trimG);
  R.trimD = prefs.getInt("trimD", R.trimD);
  R.bord = prefs.getBool("bord", R.bord);
  R.bordInv = prefs.getBool("bordInv", R.bordInv);
  R.lum = prefs.getInt("lum", R.lum);
  R.servo = prefs.getBool("servo", R.servo);
  R.pont = prefs.getFloat("pont", R.pont);
  R.bat = prefs.getBool("bat", R.bat);
  prefs.end();
}

// ---------- Bluetooth (service UART Nordic) ----------
#define UART_SERVICE "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define UART_RX      "6e400002-b5a3-f393-e0a9-e50e24dcca9e"   // téléphone → robot
#define UART_TX      "6e400003-b5a3-f393-e0a9-e50e24dcca9e"   // robot → téléphone
BLECharacteristic *txChar = nullptr;
volatile bool connecte = false;
String entree = "";
QueueHandle_t fileCommandes;   // lignes reçues, traitées dans loop()
struct Ligne { char txt[128]; };

void envoyer(const String &msg) {
  Serial.println("> " + msg);
  if (!connecte || !txChar) return;
  String m = msg + "\n";
  // les messages longs sont découpés en morceaux de 20 octets (taille sûre)
  for (unsigned i = 0; i < m.length(); i += 20) {
    String part = m.substring(i, min((unsigned)m.length(), i + 20));
    txChar->setValue((uint8_t *)part.c_str(), part.length());
    txChar->notify();
    delay(4);
  }
}

class Serveur : public BLEServerCallbacks {
  void onConnect(BLEServer *s) override { connecte = true; }
  void onDisconnect(BLEServer *s) override { connecte = false; }
};
class Reception : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *c) override {
    String v = String(c->getValue().c_str());
    for (char ch : v) {
      if (ch == '\n' || ch == '\r') {
        entree.trim();
        if (entree.length()) { Ligne l; strncpy(l.txt, entree.c_str(), sizeof(l.txt) - 1); l.txt[sizeof(l.txt) - 1] = 0; xQueueSend(fileCommandes, &l, 0); }
        entree = "";
      } else if (entree.length() < 120) entree += ch;
    }
  }
};

// ---------- Moteurs (L9110S : une entrée en PWM, l'autre à 0) ----------
const int PWM_FREQ = 20000, PWM_BITS = 10, PWM_MAX = (1 << PWM_BITS) - 1;
float cibleG = 0, cibleD = 0;    // vitesses voulues, -100..100
float actuG = 0, actuD = 0;      // vitesses actuelles (rampe douce)
unsigned long finMouvement = 0;  // arrêt automatique (sécurité)

void piloter(int p1, int p2, float pct) {
  int duty = (int)(fabs(pct) / 100.0f * R.maxPct / 100.0f * PWM_MAX);
  if (pct > 0.5f)       { ledcWrite(p1, duty); ledcWrite(p2, 0); }
  else if (pct < -0.5f) { ledcWrite(p1, 0);    ledcWrite(p2, duty); }
  else                  { ledcWrite(p1, 0);    ledcWrite(p2, 0); }
}
void appliquerMoteurs() {
  float g = actuG, d = actuD;
  if (g != 0) g = constrain(g * (100 + R.trimG) / 100.0f, -100, 100);
  if (d != 0) d = constrain(d * (100 + R.trimD) / 100.0f, -100, 100);
  piloter(PIN_A1, PIN_A2, R.invG ? -g : g);
  piloter(PIN_B1, PIN_B2, R.invD ? -d : d);
}
void bouger(float g, float d, unsigned long ms) {
  cibleG = constrain(g, -100, 100); cibleD = constrain(d, -100, 100);
  finMouvement = millis() + constrain(ms, 0UL, 5000UL);
}
void stop(bool net = false) {
  cibleG = cibleD = 0; finMouvement = 0;
  if (net) { actuG = actuD = 0; appliquerMoteurs(); }
}

// ---------- Danse (petite chorégraphie non bloquante) ----------
struct Pas { int g, d, ms; };
const Pas DANSE[] = { {60, -60, 250}, {-60, 60, 250}, {60, -60, 250}, {-60, 60, 250}, {50, 50, 200}, {-50, -50, 200}, {0, 0, 150} };
int pasDanse = -1; unsigned long finPas = 0;

// ---------- Suivi de ligne ----------
bool ligne = false; unsigned long ligneFin = 0;

// ---------- Capteurs de bord ----------
bool videG = false, videD = false;
unsigned long derniereAlerte = 0;
bool lireVide(int pin) { bool haut = digitalRead(pin) == HIGH; return R.bordInv ? !haut : haut; }

// ---------- Batterie ----------
float tensionBat = 0; int pctBat = -1;
void lireBatterie() {
  if (!R.bat) { tensionBat = 0; pctBat = -1; return; }
  uint32_t mv = 0; for (int i = 0; i < 16; i++) mv += analogReadMilliVolts(PIN_BAT);
  float v = mv / 16.0f / 1000.0f * R.pont;
  tensionBat = tensionBat == 0 ? v : tensionBat * 0.8f + v * 0.2f;
  if (tensionBat < 3.0f) { pctBat = -1; return; }       // pont non câblé
  // 2 accus Li-ion en série : 6,4 V = vide, 8,4 V = plein (courbe simplifiée)
  const float T[] = { 6.4, 6.8, 7.2, 7.4, 7.6, 7.8, 8.0, 8.2, 8.4 };
  const int P[] =   { 0,   5,   15,  30,  50,  65,  80,  92,  100 };
  pctBat = 0;
  for (int i = 0; i < 8; i++) if (tensionBat >= T[i]) pctBat = P[i] + (int)((min(tensionBat, T[i + 1]) - T[i]) / (T[i + 1] - T[i]) * (P[i + 1] - P[i]));
  pctBat = constrain(pctBat, 0, 100);
}

// ---------- LED ----------
Adafruit_NeoPixel leds(NB_LED, PIN_LED, NEO_GRB + NEO_KHZ800);
uint8_t ledR = 255, ledV = 181, ledB = 71;   // ambre par défaut
String effet = "respire";
void majLeds() {
  static unsigned long t0 = 0; unsigned long t = millis(); if (t - t0 < 30) return; t0 = t;
  leds.setBrightness(R.lum);
  float k = 1;
  if (pctBat >= 0 && pctBat < 10 && effet != "eteint") { // batterie presque vide : rouge qui clignote doucement
    k = (sin(t / 300.0) + 1) / 2; for (int i = 0; i < NB_LED; i++) leds.setPixelColor(i, leds.Color(255 * k, 0, 0)); leds.show(); return;
  }
  if (effet == "eteint") k = 0;
  else if (effet == "respire") k = 0.25 + 0.75 * (sin(t / 900.0) + 1) / 2;
  else if (effet == "clignote") k = (t / 250) % 2;
  if (effet == "arcenciel") { for (int i = 0; i < NB_LED; i++) leds.setPixelColor(i, leds.gamma32(leds.ColorHSV((t * 40 + i * 65536 / NB_LED) & 0xFFFF))); }
  else if (effet == "charge") { int p = (t / 90) % NB_LED; for (int i = 0; i < NB_LED; i++) { float a = i == p ? 1 : (i == (p + NB_LED - 1) % NB_LED ? 0.4 : 0.05); leds.setPixelColor(i, leds.Color(ledR * a, ledV * a, ledB * a)); } }
  else for (int i = 0; i < NB_LED; i++) leds.setPixelColor(i, leds.Color(ledR * k, ledV * k, ledB * k));
  leds.show();
}

// ---------- Servo de tête (option) : impulsion 0,5 à 2,5 ms à 50 Hz ----------
bool servoPret = false;
void tete(int angle) {
  if (!R.servo) return;
  if (!servoPret) { ledcAttach(PIN_SERVO, 50, 16); servoPret = true; }
  angle = constrain(angle, 0, 180);
  uint32_t us = 500 + angle * 2000 / 180;
  ledcWrite(PIN_SERVO, us * 65535UL / 20000UL);
}

// ---------- Réglages par commande ----------
String dumpReglages() {
  return "CFG max=" + String(R.maxPct) + " vit=" + String(R.vitesse) + " invG=" + String(R.invG) + " invD=" + String(R.invD) +
         " trimG=" + String(R.trimG) + " trimD=" + String(R.trimD) + " bord=" + String(R.bord) + " bordInv=" + String(R.bordInv) +
         " lum=" + String(R.lum) + " servo=" + String(R.servo) + " pont=" + String(R.pont, 3) + " bat=" + String(R.bat) + " v=" VERSION;
}
void reglage(String cle, String val) {
  prefs.begin("belze", false);
  int i = val.toInt(); bool b = i != 0;
  if (cle == "max")          { R.maxPct = constrain(i, 20, 100); prefs.putInt("max", R.maxPct); }
  else if (cle == "vit")     { R.vitesse = constrain(i, 20, 100); prefs.putInt("vit", R.vitesse); }
  else if (cle == "invG")    { R.invG = b; prefs.putBool("invG", b); }
  else if (cle == "invD")    { R.invD = b; prefs.putBool("invD", b); }
  else if (cle == "trimG")   { R.trimG = constrain(i, -30, 30); prefs.putInt("trimG", R.trimG); }
  else if (cle == "trimD")   { R.trimD = constrain(i, -30, 30); prefs.putInt("trimD", R.trimD); }
  else if (cle == "bord")    { R.bord = b; prefs.putBool("bord", b); }
  else if (cle == "bordInv") { R.bordInv = b; prefs.putBool("bordInv", b); }
  else if (cle == "lum")     { R.lum = constrain(i, 0, 255); prefs.putInt("lum", R.lum); }
  else if (cle == "servo")   { R.servo = b; prefs.putBool("servo", b); }
  else if (cle == "pont")    { R.pont = constrain(val.toFloat(), 1.0f, 10.0f); prefs.putFloat("pont", R.pont); }
  else if (cle == "bat")     { R.bat = b; prefs.putBool("bat", b); }
  else if (cle == "reset")   { prefs.clear(); prefs.end(); chargerReglages(); envoyer(dumpReglages()); return; }
  prefs.end();
  envoyer(dumpReglages());
}

// ---------- Interprétation des commandes ----------
void executer(String cmd) {
  int sp = cmd.indexOf(' ');
  String mot = sp < 0 ? cmd : cmd.substring(0, sp); mot.toUpperCase();
  String reste = sp < 0 ? "" : cmd.substring(sp + 1); reste.trim();
  long a = 0, b = 0, c = 0; int n = sscanf(reste.c_str(), "%ld %ld %ld", &a, &b, &c);
  float v = R.vitesse;
  pasDanse = -1;
  if (mot == "AV")      bouger(v, v, n >= 1 ? a : 400);
  else if (mot == "AR") bouger(-v, -v, n >= 1 ? a : 400);
  else if (mot == "TG") bouger(-v, v, n >= 1 ? a : 300);
  else if (mot == "TD") bouger(v, -v, n >= 1 ? a : 300);
  else if (mot == "ST") { if (ligne) { ligne = false; envoyer("LIGNE off"); } stop(true); }
  else if (mot == "LIGNE") { ligne = a != 0; ligneFin = millis() + 120000UL; stop(true); envoyer(ligne ? "LIGNE on" : "LIGNE off"); }
  else if (mot == "M")  bouger(a, b, n >= 3 ? c : 400);
  else if (mot == "DA") { pasDanse = 0; finPas = 0; }
  else if (mot == "LED")   { ledR = constrain(a, 0, 255); ledV = constrain(b, 0, 255); ledB = constrain(c, 0, 255); if (effet == "eteint") effet = "fixe"; }
  else if (mot == "LEDFX") { effet = reste; effet.toLowerCase(); }
  else if (mot == "TETE")  tete(a);
  else if (mot == "CFG?")  envoyer(dumpReglages());
  else if (mot == "CFG")   { int s2 = reste.indexOf(' '); if (s2 > 0) reglage(reste.substring(0, s2), reste.substring(s2 + 1)); }
  else if (mot == "PING")  envoyer("PONG");
  else envoyer("ERR " + mot);
}

// ---------- Démarrage ----------
BLEServer *serveur = nullptr;
bool etaitConnecte = false;

void setup() {
  Serial.begin(115200);
  fileCommandes = xQueueCreate(16, sizeof(Ligne));
  chargerReglages();
  ledcAttach(PIN_A1, PWM_FREQ, PWM_BITS); ledcAttach(PIN_A2, PWM_FREQ, PWM_BITS);
  ledcAttach(PIN_B1, PWM_FREQ, PWM_BITS); ledcAttach(PIN_B2, PWM_FREQ, PWM_BITS);
  stop(true);
  pinMode(PIN_BORD_G, INPUT); pinMode(PIN_BORD_D, INPUT);
  analogSetPinAttenuation(PIN_BAT, ADC_11db);
  leds.begin(); leds.clear(); leds.show();

  String nom = "Belze-Corps";
  BLEDevice::init(nom.c_str());
  serveur = BLEDevice::createServer();
  serveur->setCallbacks(new Serveur());
  BLEService *svc = serveur->createService(UART_SERVICE);
  txChar = svc->createCharacteristic(UART_TX, BLECharacteristic::PROPERTY_NOTIFY);
  txChar->addDescriptor(new BLE2902());
  BLECharacteristic *rx = svc->createCharacteristic(UART_RX, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new Reception());
  svc->start();
  BLEAdvertising *pub = BLEDevice::getAdvertising();
  pub->addServiceUUID(UART_SERVICE);
  pub->setScanResponse(true);
  BLEDevice::startAdvertising();
  Serial.println("Belze-Corps " VERSION " prêt");
}

// ---------- Boucle ----------
void loop() {
  unsigned long t = millis();

  // 1. commandes reçues
  Ligne l;
  while (xQueueReceive(fileCommandes, &l, 0) == pdTRUE) executer(String(l.txt));
  if (Serial.available()) { String s = Serial.readStringUntil('\n'); s.trim(); if (s.length()) executer(s); }

  // 2. connexion / déconnexion
  if (connecte && !etaitConnecte) { etaitConnecte = true; delay(300); envoyer("BONJOUR " VERSION); envoyer(dumpReglages()); effet = "respire"; }
  if (!connecte && etaitConnecte) { etaitConnecte = false; stop(true); pasDanse = -1; effet = "respire"; delay(200); BLEDevice::startAdvertising(); }

  // 3. danse
  if (pasDanse >= 0 && t >= finPas) {
    if (pasDanse >= (int)(sizeof(DANSE) / sizeof(Pas))) { pasDanse = -1; stop(); }
    else { bouger(DANSE[pasDanse].g, DANSE[pasDanse].d, DANSE[pasDanse].ms + 50); finPas = t + DANSE[pasDanse].ms; pasDanse++; }
  }

  // 4. sécurité : fin de mouvement
  if (finMouvement && t >= finMouvement) stop();

  // 5. capteurs de bord : jamais avancer vers le vide
  videG = lireVide(PIN_BORD_G); videD = lireVide(PIN_BORD_D);
  bool avance = cibleG > 0 || cibleD > 0 || actuG > 1 || actuD > 1;
  if (ligne) {
    // capteur au-dessus du noir = même lecture que le vide ; la ligne passe entre les deux capteurs
    float v = R.vitesse * 0.55f;
    if (t > ligneFin) { ligne = false; stop(true); envoyer("LIGNE fin"); }
    else if (videG && !videD) bouger(-v * 0.2f, v, 150);      // la ligne part à gauche
    else if (videD && !videG) bouger(v, -v * 0.2f, 150);      // la ligne part à droite
    else bouger(v, v, 150);                                   // tout droit (ou croisement)
  }
  else if (R.bord && (videG || videD) && avance) {
    pasDanse = -1; stop(true);
    bouger(-60, -60, 300);   // petit recul
    if (t - derniereAlerte > 1000) { derniereAlerte = t; envoyer(String("BORD ") + (videG && videD ? "GD" : videG ? "G" : "D")); }
  }

  // 6. rampe douce (toutes les 10 ms, 8 % par pas ; l'arrêt est plus rapide)
  static unsigned long tRampe = 0;
  if (t - tRampe >= 10) {
    tRampe = t;
    auto rampe = [](float &a, float c) { float pas = (c == 0) ? 15 : 8; if (fabs(c - a) <= pas) a = c; else a += (c > a ? pas : -pas); };
    rampe(actuG, cibleG); rampe(actuD, cibleD);
    appliquerMoteurs();
  }

  // 7. batterie et état (toutes les 2 s)
  static unsigned long tEtat = 0;
  if (t - tEtat >= 2000) {
    tEtat = t; lireBatterie();
    envoyer("ETAT bat=" + String(tensionBat, 2) + " pct=" + String(pctBat) + " bordG=" + String(videG) + " bordD=" + String(videD) + " mvt=" + String(cibleG != 0 || cibleD != 0));
  }

  // 8. LED
  majLeds();
  delay(2);
}
