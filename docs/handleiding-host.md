# Handleiding — hostscherm (testsprong & Ski Jump)

Het hostscherm draait op de **telefoon**, in de app "Toelatingssysteem".
Dit ene scherm doet twee dingen: de testsprong beoordelen, én meteen ook
tonen of de bezoeker naar de Ski Jump mag.

Bezoekers scannen hun bandje **enkel aan de kiosk** van de experience. Met
de telefoon zelf wordt niets gescand: een bandje tegen de telefoon houden
doet niets.

De pc waar het systeem op draait, toont het beheerscherm (zie
`handleiding-beheer.md`). De pc moet aan staan en het systeem moet draaien,
anders werkt de telefoon niet.

## Opstarten

Open de app op de telefoon. De telefoon moet op **hetzelfde wifinetwerk**
zitten als de pc.

- **De eerste keer** zoekt de app de pc zelf op het netwerk ("Server
  zoeken…", enkele seconden) en opent daarna het hostscherm. Je hoeft
  niets in te typen.
- Vindt de app de pc niet, dan opent het venster **Instellingen**.
  Tik op **Automatisch zoeken**, of vul het adres in dat op de pc staat
  (beheerscherm → tabblad **Systeem** → "Verbinden met de telefoon-app",
  bv. `10.18.0.155:8000`) en tik op **Opslaan**.
- De app onthoudt dit. De volgende keren opent ze meteen het hostscherm.

## Toestel koppelen (eenmalig)

Een nieuwe telefoon mag nog niet scannen: het hostscherm toont dan
**"Toestel koppelen"**. Zo kan geen enkel ander toestel op het netwerk
bandjes goedkeuren.

1. Vraag een beheerder om een **koppelcode**. Die maakt ze aan op de pc:
   beheerscherm → tabblad **Systeem** → **Nieuwe koppelcode** (6 cijfers,
   10 minuten geldig, voor één telefoon).
2. Typ de code in bij **Koppelcode**.
3. Controleer de **naam** van de telefoon (bv. "Host 1") en tik op
   **Koppelen**.

Dit hoeft maar één keer. Verschijnt "Toestel koppelen" later opnieuw, dan
werd de telefoon ontkoppeld op het beheerscherm (bv. omdat hij verloren
was): vraag dan een nieuwe code.

Vijf keer een foute code na elkaar? Dan blokkeert het systeem de telefoon
5 minuten. Wacht en probeer daarna opnieuw met een juiste code.

## Spelers van de kiosk

Het scherm toont **"Wacht op de volgende speler"**. Zodra een speler aan
de kiosk start, verschijnt hij vanzelf: voornaam, de eerste letter van de
achternaam en de foto. Geef dan het oordeel zoals hieronder bij "Werking".

Staat er **"Geen kiosk ingesteld"**, dan komen er geen spelers binnen:
vraag een beheerder om de kiosk in te stellen (beheerscherm, tabblad
**Systeem**).

- **Meerdere spelers tegelijk?** Dan verschijnt **"Wie springt er?"** met
  een knop per speler. Tik op wie nu springt. Na het oordeel kies je de
  volgende.
- **Meerdere telefoons?** Een speler verschijnt op elke telefoon. Zodra
  hij op één telefoon een oordeel kreeg, kan dat op de andere niet meer.
- Namen worden nergens bewaard; ze staan enkel op het scherm zolang de
  speler aan de beurt is.

## Werking

1. Het scherm toont **"Wacht op de volgende speler"**.
2. De bezoeker scant zijn bandje aan de kiosk. Je ziet meteen de speler en
   zijn status van vandaag, met een duidelijke kleur:

   | Kleur | Betekenis |
   |---|---|
   | 🟢 Groen — "1e poging" | Bezoeker mag de testsprong doen, eerste kans vandaag |
   | 🟠 Oranje — "2e poging – laatste kans" | Herkansing na een afgekeurde 1e sprong |
   | 🟢 Groen — "Geslaagd – mag naar de Ski Jump" | Al geslaagd vandaag: mag naar de Ski Jump of een cliff jump doen |
   | 🔴 Rood — "Vandaag niet meer toegestaan" | Twee keer afgekeurd, mag niet meer springen |

3. **Bij oranje of het eerste groen** (1e/2e poging): beoordeel de sprong en
   druk op de grote knop **GESLAAGD** (goed) of **GEFAALD** (fout). Hier
   is **geen tijdslimiet**: het scherm blijft staan tot je een oordeel
   geeft, hoe lang de sprong ook duurt.
   - Wordt de sprong goedgekeurd? Dan toont het scherm meteen "Geslaagd – mag
     naar de Ski Jump" met een leeglopende balk, en sluit zichzelf na
     5 seconden automatisch af.
   - Bij "2e poging – laatste kans" die ook wordt afgekeurd, toont het
     scherm "Vandaag niet meer toegestaan" met dezelfde balk, en sluit
     zichzelf na 5 seconden automatisch af.
4. **Bij "Geslaagd – mag naar de Ski Jump"** (al geslaagd, komt terug via de kiosk):
   er is geen oordeel nodig. Er loopt **geen timer**: het scherm blijft
   staan tot jij kiest.
   - Deed de bezoeker de **Ski Jump** of een **cliff jump**? Druk op
     **GESPRONGEN**.
   - **Niet gesprongen?** Druk op **"Geen sprong / annuleer"**.

   Beide knoppen stoppen ook de game aan de kiosk (na een cliff jump of
   zonder sprong stopt die niet vanzelf).
5. **Bij "Vandaag niet meer toegestaan"** (komt terug via de kiosk): laat
   deze bezoeker niet springen. Er loopt **geen timer**: druk op **"Geen
   sprong / annuleer"**. Dat stopt ook zijn game aan de kiosk.

**Sprong toch niet doorgegaan?** (bezoeker bedenkt zich, wordt weggeroepen, …)
Druk dan, tijdens het beoordelen, op de knop **"Geen sprong /
annuleer"** onder de knoppen. Dit wist de openstaande sprong meteen,
zonder dat de status verandert, en stopt ook de game van die speler aan de
kiosk (net als GESLAAGD of GEFAALD). De speler kan later opnieuw starten
aan de kiosk.

**2e poging?** Na een afgekeurde 1e sprong scant de speler opnieuw aan de
kiosk; hij verschijnt dan opnieuw, in het oranje.

## Belangrijk

- **Een nieuwe speler van de kiosk verschijnt altijd**, ook als de vorige
  nog op een oordeel wacht. Het scherm toont dan meteen de nieuwe speler.
  De vorige kreeg dan geen oordeel en behoudt gewoon zijn status (net
  alsof je "Geen sprong / annuleer" had gedrukt) — hij mag dus later
  opnieuw. Geef het oordeel dus vóór de volgende speler aan de kiosk start.
- Staat een geslaagde speler nog open als de volgende speler binnenkomt,
  dan telt dat als "geen sprong": druk dus eerst op **GESPRONGEN** als hij
  wel sprong.
- **Verkeerde knop gedrukt?** Een vaste medewerker past de status aan met
  het **potloodje** rechtsonder (zie hieronder).

## Status aanpassen (potloodje)

Zolang er een speler op het scherm staat, staat rechtsonder een rond
knopje met een **potloodje**. Daarmee past een **vaste medewerker** (of
de beheerder) de status van die speler aan, bv. na een verkeerde knop of
om iemand een extra kans te geven.

1. Tik op het potloodje. Het scherm blijft staan zolang het venster open
   is; de huidige status staat gemarkeerd met **nu**.
2. Kies de nieuwe status: **1e poging**, **2e poging – laatste kans**,
   **Geslaagd** of **Vandaag niet meer toegestaan**.
3. Vul een **reden** in (verplicht; komt in het logboek).
4. Tik de **pincode van de vaste medewerkers** in en tik op **Opslaan**.

De speler verschijnt meteen opnieuw met de nieuwe status; geeft die recht
op een sprong, dan kan je meteen een oordeel geven. Kreeg hij al een
oordeel (of "Geen sprong"), dan zie je de nieuwe status even en gaat het
scherm terug naar wachten: hij scant dan opnieuw aan de kiosk.

- De pincode geldt enkel voor deze ene wijziging: er wordt niet ingelogd
  en er blijft niets op de telefoon staan.
- **Studenten** kunnen dit niet: hun pincode wordt geweigerd.
- Vijf keer een foute pincode na elkaar blokkeert 5 minuten, net als bij
  het inloggen.
- Elke wijziging staat in het logboek ("Handmatige wijziging"), met de
  groep, de telefoon, de oude en de nieuwe status.
- **Annuleren** sluit het venster zonder iets te veranderen.

## Geen verbinding

Verliest de telefoon de verbinding met de pc (wifi weg, pc uit, …), dan
verschijnt meteen het venster **"Geen verbinding"**. **Laat dan niemand
springen of naar de Ski Jump gaan** — de status kan niet opgeslagen worden.

Je hoeft meestal niets te doen:
- Komt de verbinding terug, dan verdwijnt het venster vanzelf ("Verbinding
  hersteld").
- Kreeg de pc intussen een ander adres, dan zoekt de app hem zelf opnieuw
  op het netwerk (onderaan in het geel: "Server wordt automatisch
  gezocht…") en laadt alles vanzelf ("Server gevonden op …").

Blijft het venster staan: controleer of de pc aan staat en het systeem
draait, en of de telefoon op het juiste wifi zit. Met **Opnieuw proberen**
probeer je meteen opnieuw; met **Instellingen** kan je het adres zelf
aanpassen (zie "Opstarten" hierboven).

## Server niet vertrouwd

Toont de app **"Server niet vertrouwd"**, dan antwoordt er wel iets op het
adres van de pc, maar niet met de vaste herkenningscode van het systeem.
**Laat dan niemand springen** en verwittig een beheerder. Dit gebeurt
normaal enkel nadat het systeem op de pc volledig opnieuw geïnstalleerd
werd; de beheerder kan het dan oplossen (zie "Instellingen openen").

## Instellingen openen

Er is bewust geen instellingenknop op het scherm. Houd je vinger **10
seconden ononderbroken** ergens op het scherm, tot het venster
**Instellingen** opent. Het heeft twee delen:
- **Server:** het adres van de pc wijzigen, of **Automatisch zoeken**.
  Hier staat ook de **certificaatcode** (bv. `A6A9 E891 DBC2 04C5`): die
  moet gelijk zijn aan de code op de pc (beheerscherm → **Systeem**). Na
  "Server niet vertrouwd" staat hier de nieuwe code met de knop **Nieuw
  certificaat vertrouwen**: enkel gebruiken als de code gelijk is aan die
  op de pc.
- **Dit toestel:**
  - welk scherm deze telefoon opent: het **Hostscherm** of het
    **Beheerscherm**;
  - **App vastzetten** aan of uit (zie hieronder).

Wijzigingen gelden pas na **Opslaan**. Onderaan staat de **versie van de app**
(handig als je hulp vraagt). De naam van de telefoon stel je één keer in, bij
het koppelen.

## App vastzetten (enkel voor de beheerder)

Zodat niemand de app per ongeluk verlaat: instellingen (10 seconden
drukken) → zet **App vastzetten** aan → **Opslaan** → in het venster van
Android **Ik snap het**. De thuisknop en de knop voor recente apps werken
dan niet meer, en de app zet zichzelf ook na een herstart opnieuw vast.
Losmaken: instellingen → zet **App vastzetten** uit → **Opslaan**.

Zet op de telefoon ook **"Pincode vragen voor losmaken"** aan
(Instellingen → Beveiliging → App vastzetten; de naam verschilt per merk).
Probeert iemand dan de app los te maken met het gebaar dat Android toont,
dan gaat de telefoon op slot en is de pincode van de telefoon nodig.

## Testen zonder kiosk (demo)

Op het beheerscherm, tabblad **Systeem**, stuurt **Testspeler sturen** een
verzonnen speler naar elk gekoppeld hostscherm — handig om het scherm uit
te proberen zonder de kiosk.
