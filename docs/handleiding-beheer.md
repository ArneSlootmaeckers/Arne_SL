# Handleiding — beheerscherm (bevoegd personeel)

Het beheerscherm draait op de **pc**. Dubbelklik op de snelkoppeling
"Toelatingssysteem" op het bureaublad: het systeem start en er opent één
venster met **"Het systeem draait"**. Dan is alles klaar: de telefoons en
de kiosk werken, en **je hoeft daar niets in te geven**. De telefoons van
de hosts tonen het hostscherm (zie `handleiding-host.md`).

Onder "Het systeem draait" zie je ook meteen of alles werkt, zonder
pincode:
- **Kiosk**: wanneer de kiosk laatst antwoordde (groen), of wat er mis is
  (rood), of "Niet ingesteld".
- **Telefoons**: hoeveel er gekoppeld zijn en wanneer er laatst een actief
  was. Oranje als geen enkele telefoon de laatste 5 minuten iets deed
  (staat de app open?).

Wil je iets beheren (logboek, dagoverzicht, telefoons koppelen, pincodes,
updates)? Klik op **Naar beheer** en log in met de pincode van je groep.
**← Startscherm** brengt je terug.

Staat er in het rood **"Het systeem reageert niet"**? Laat dan niemand
springen en dubbelklik opnieuw op de snelkoppeling.

**Venster per ongeluk gesloten?** Geen probleem: het systeem draait
gewoon verder voor de telefoons. Dubbelklik opnieuw op de snelkoppeling om
het venster terug te openen. Het systeem echt stoppen gaat enkel via
**Systeem → Applicatie afsluiten**.

Je kan het beheerscherm ook op een telefoon openen, via de knop
**"Beheer"** rechtsboven op het hostscherm.

Log in met de pincode van je groep. Er zijn drie groepen, elk met één
pincode, en het systeem bewaart geen namen:

| Groep | Ziet en mag |
|---|---|
| **Beheerder** | Alle tabbladen: ook Pincodes en Systeem |
| **Vaste medewerkers** | Spelers (bekijken én status aanpassen), Logs, Dagoverzicht |
| **Studenten** | Enkel Spelers: bekijken, niet aanpassen |

Na **5 foute pincodes** na elkaar is dat toestel **5 minuten geblokkeerd**
(zo valt een pincode niet te raden); wacht dan en probeer opnieuw. Na
**2 minuten inactiviteit** log je automatisch uit. Rechtsboven zie je je
groep; met het **uitlog-icoontje** ernaast log je af, en **← Hostscherm**
opent het hostscherm (op de pc zelf: **← Startscherm**).

## Tabblad "Spelers"

Een lijst van **alle spelers van vandaag**, de laatste bovenaan: het uur,
een korte **code** (bv. `611E08B5`), de **status** en de **telefoon**. De
lijst ververst zich vanzelf; **Vernieuwen** doet het meteen. Namen worden
niet bewaard: je herkent een speler aan het uur, de telefoon en de code.

Een **testspeler** (Systeem → Testspeler sturen) staat er als **TEST**,
lichter weergegeven, en telt niet mee in het dagoverzicht.

Klik op een speler:
- je ziet zijn huidige status en de **geschiedenis van vandaag** (geopend,
  oordelen, geen sprong, wijzigingen), in gewone taal, bv. "Gefaald: 1e
  poging → 2e poging";
- onder **"Status aanpassen"** kies je **1e poging**, **2e poging – laatste
  kans**, **Geslaagd** of **Vandaag niet meer toegestaan**, vul je een
  **reden** in (verplicht) en klik je op **Toepassen**. Dat wordt gelogd met
  je groep, de oude en de nieuwe status. Studenten zien dit deel niet: zij
  kunnen enkel kijken.

Gebruik dit enkel om een fout te corrigeren, niet als vervanging voor een
echte beoordeling. **Staat de speler nu op het hostscherm?** Dan is het
**potloodje** rechtsonder daar sneller (zie `handleiding-host.md`, "Status
aanpassen"). Ken je de volledige code (UUID, bv. uit een export)? Typ ze
onderaan in het zoekvak.

## Tabblad "Logs"

Toont standaard de logs van vandaag, de laatste bovenaan. Filter op datum,
speler, groep en/of type gebeurtenis, en klik **Zoek**.
- **Uur**: met een datum ingevuld enkel het uur; zonder datum ook de dag.
- **Speler**: de korte code van een speler. Klik erop om enkel die speler
  te zien.
- **Bron**: welke telefoon iets deed (de naam van het koppelen, bv.
  "Host 1"), of **Beheer (pc)** / **Beheer (telefoon)** voor iets op het
  beheerscherm, of **Kiosk**; **Groep**: welke groep iets deed.
- **Detail**: in gewone taal, bv. "Gefaald: 1e poging → 2e poging".

Met **Exporteer CSV** download je precies de gefilterde lijst als
CSV-bestand, bijvoorbeeld voor een incidentonderzoek of rapportage (met de
volledige code van elke speler).

## Tabblad "Dagoverzicht"

Kies een datum en klik **Toon** voor het aantal testsprongen, hoeveel
daarvan geslaagd waren, hoeveel spelers op hun 2e poging staan en hoeveel
vandaag niet meer mogen, hoe vaak een geslaagde speler nog sprong (Ski
Jump of cliff jump, "Gesprongen" op het hostscherm), en de gemiddelde tijd
tussen twee sprongen bij de testsprong die dag.

## Tabblad "Pincodes" (enkel voor de beheerder)

Bovenaan zie je de drie groepen, wat ze mogen en of hun pincode ingesteld
is.
- **Pincode instellen of wijzigen**: kies de groep, typ de nieuwe pincode
  twee keer en klik **Opslaan**. Minstens 6 tekens, en elke groep een
  andere. De vorige pincode van die groep werkt meteen niet meer: geef de
  nieuwe door aan iedereen van die groep. **Wijzig de pincode van een groep
  als er iemand van die groep vertrekt.**
- **Uitzetten**: niemand van die groep kan nog inloggen (bv. buiten het
  seizoen voor studenten), tot je een nieuwe pincode instelt. De beheerder
  zelf kan niet uitgezet worden.
- Een oudere pincode van minder dan 6 tekens blijft werken, maar wie
  daarmee inlogt, ziet een oranje balk: stel dan een nieuwe in.

## Tabblad "Systeem" (enkel voor de beheerder)

Van boven naar onder: wat je dagelijks nodig hebt eerst, wat zelden nodig
is onderaan.

**Koppeling met de Lemon-kiosk** toont of de kiosk spelers doorstuurt:
het ingestelde adres van de kiosk, of het ophalen (fallback) aan staat, of
het stopbericht (na een oordeel of "geen sprong") lukt, en wanneer de
laatste spelers binnenkwamen. Met **Testspeler sturen** verschijnt een
verzonnen speler op elk gekoppeld hostscherm, om te testen zonder kiosk.

**De kiosk instellen**: klik **Instellingen wijzigen** (staat de kiosk nog
niet ingesteld, dan staat dat deel al open). Vul het **IP-adres** van de
kiosk in (te krijgen van IT, bv. `10.12.0.170`) en de **poort** (normaal
`4100`), en klik **Opslaan**. Dat geldt meteen, zonder herstart, en blijft
staan bij updates. Vink **Spelers zelf ophalen** aan als het doorsturen
door de kiosk niet lukt. Een leeg IP-adres zet de koppeling uit. Daar staat
ook het adres om aan Lemon door te geven.

Onder **Laatste contact met de kiosk** staat elke poging van de kiosk sinds
het systeem startte, ook als die geweigerd werd: wanneer, van welk adres,
en wat er gebeurde. Zo zie je waar het misloopt:
- **Leeg**, terwijl er een experience startte: de kiosk bereikt deze pc
  niet. Kijk bij **Instellingen wijzigen** of Lemon het juiste adres
  gebruikt, of zet daar het ophalen (GET) aan.
- **"Geweigerd: komt van …"**: de kiosk stuurt vanaf een ander adres dan
  ingesteld. Pas het IP-adres van de kiosk aan, of vraag IT waarom het
  adres verandert.
- **"Geweigerd: geen kiosk ingesteld"**: vul het IP-adres van de kiosk in.
- **"Ongeldige gegevens (…)"**: de kiosk stuurt een ander formaat; tussen
  haakjes staat welk veld niet klopt (nooit de gegevens zelf).
- **"Onverwacht antwoord van de kiosk (geen JSON: …)"**: bij het ophalen
  (GET) kreeg de pc iets anders dan een lijst spelers. Tussen haakjes staat
  wat voor antwoord het was (bv. `text/html, 512 bytes`), nooit de inhoud.
  Een **leeg** antwoord (geen game bezig) is geen fout en verschijnt hier
  niet.

**Gekoppelde toestellen**: enkel telefoons die je hier gekoppeld hebt,
mogen spelers openen en een oordeel geven.
- **Nieuwe koppelcode** toont een code van 6 cijfers, 10 minuten geldig,
  voor één telefoon. Typ die in op de telefoon, in het scherm "Toestel
  koppelen", samen met de naam van de telefoon. Klik daarna op
  **Vernieuwen** om de telefoon in de lijst te zien.
- De lijst toont elke gekoppelde telefoon, wanneer hij gekoppeld werd en
  wanneer hij laatst iets deed.
- **Ontkoppelen**: de telefoon kan meteen niets meer (bv. bij verlies of
  diefstal). Opnieuw gebruiken kan pas met een nieuwe koppelcode.

**Updates**: zie "Updates" hieronder.

**Verbinden met de telefoon-app** toont het adres van de pc (bv.
`10.18.0.155:8000`). Normaal vindt de telefoon-app de pc vanzelf; lukt dat
niet, vul dan dit adres in bij de instellingen van de app (op de telefoon
10 seconden ergens op het scherm drukken). Wissel je van netwerk, klik dan
op **Vernieuwen**. Daaronder staat de **certificaatcode** (bv. `A6A9 E891
DBC2 04C5`): de app toont dezelfde code bij haar instellingen. Zo kan je
nakijken dat een telefoon echt met deze pc praat.

**Applicatie afsluiten** sluit het systeem netjes af: het host- en
beheerscherm werken vanaf dan niet meer, ook niet op de telefoons. Vraagt
eerst een bevestiging. Opnieuw opstarten kan **enkel via de pc zelf**
(snelkoppeling op het bureaublad) — niet vanaf een telefoon. Gebruik dit
dus bij het einde van de dag of voor onderhoud, niet zomaar tussendoor.

Vaste medewerkers en studenten zien de tabbladen Pincodes en Systeem niet,
en kunnen de applicatie dus ook niet afsluiten.

## Verbindingsproblemen

- Een **rode balk bovenaan** ("Geen verbinding met de server") betekent
  dat wijzigingen niet opgeslagen worden — wacht tot de balk verdwijnt
  voor je verdergaat.
- Krijgen de **telefoons** geen verbinding: controleer of de pc aan staat
  en het systeem draait, en of de telefoons op **hetzelfde netwerk** zitten
  als de pc. Een gastennetwerk (bv. "SPARKX Guest") werkt niet: daar
  kunnen toestellen elkaar niet bereiken. Gebruik dan een eigen
  routertje, waar de pc met een netwerkkabel op aangesloten is en de
  telefoons op het wifi.

## Telefoons klaarzetten

Per telefoon, één keer:
1. Installeer de app en open ze. Ze zoekt de pc zelf en opent het
   hostscherm.
2. **Koppel de telefoon**: maak hier op het tabblad **Systeem** een
   **Nieuwe koppelcode** aan en typ die in op de telefoon (scherm
   "Toestel koppelen").
3. Geef de telefoon bij het koppelen een naam (bv. "Host 1"): dat is het
   veld onder de koppelcode. Zo zie je in de logs welke telefoon wat gedaan
   heeft. Dit gebeurt maar één keer.
4. Zet in de Android-instellingen een **pincode** op de telefoon, en zet
   **"Pincode vragen voor losmaken"** aan (Instellingen → Beveiliging →
   App vastzetten; de naam verschilt per merk).
5. In de app: 10 seconden drukken → zet **App vastzetten** aan →
   **Opslaan** → **Ik snap het**.
   De hosts kunnen de app nu niet meer verlaten.

## Telefoon toont "Server niet vertrouwd"

De app vertrouwt enkel het vaste certificaat van deze pc. Toont een
telefoon "Server niet vertrouwd", dan is dat veranderd — normaal enkel
nadat het systeem op de pc volledig opnieuw geïnstalleerd werd zonder de
map `data` te bewaren. Oplossen, per telefoon:
1. Open de instellingen van de app (10 seconden drukken, of de knop
   **Instellingen** in het venster).
2. Vergelijk de **nieuwe code** daar met de certificaatcode op het tabblad
   **Systeem** hier.
3. **Enkel als ze gelijk zijn**: tik op **Nieuw certificaat vertrouwen** en
   daarna **Opslaan**. Zijn ze verschillend, doe dan niets en verwittig
   IT: dan doet mogelijk een ander toestel zich voor als de pc.

## Updates

Op het tabblad **Systeem**, blok **Updates** (enkel voor de beheerder):

- **Nu controleren**: kijkt op GitHub of er een nieuwere versie is.
- **Bijwerken naar …**: installeert de nieuwste gewone versie met één klik.
- **Beta … installeren**: installeert een beta (testversie) met één klik.
  Een beta wordt nooit automatisch geïnstalleerd.
- **Automatisch bijwerken bij het opstarten**: staat dit aan, dan
  installeert de app bij elke start eerst de nieuwste gewone versie (geen
  beta). Opstarten duurt dan wat langer.

Tijdens een update herstart het systeem: ongeveer een minuut werken het
host- en beheerscherm niet, ook niet op de telefoons. Doe het dus niet
midden in een sessie. Het venster op de pc sluit en opent vanzelf opnieuw
zodra de nieuwe versie draait. Lukt de update niet, dan wordt de vorige versie
teruggezet; dat staat dan bij **Laatste update**. De database, back-ups,
het certificaat en `backend/config.yaml` worden nooit aangeraakt.

### Telefoons

Heeft een nieuwe versie op de pc ook een nieuwere app nodig, dan toont de
app op elke telefoon het venster **Update nodig**, met een knop die de
update uit de Play Store installeert. Dat venster komt pas als die
nieuwe app ook echt in de Play Store staat; tot dan werkt de oude app
gewoon verder. Een vastgezette app wordt daarvoor even losgemaakt.

### Een nieuwe versie uitbrengen (voor wie de code onderhoudt)

1. Zet het nieuwe versienummer in `backend/app/version.py` (`APP_VERSION`),
   bv. `1.3.0`, of `1.4.0-beta.1` voor een beta.
2. Commit en push.
3. Maak op GitHub een release met als tag hetzelfde nummer met een `v`
   ervoor (`v1.3.0`). Voor een beta: vink **Set as a pre-release** aan.
   De pc's weigeren een release waarvan de tag en `APP_VERSION` verschillen.

Heeft deze versie een nieuwere telefoon-app nodig:

1. Verhoog `versionCode` in `android/webview-app/app/build.gradle.kts` en
   publiceer die app in de Play Store.
2. Zet `MIN_ANDROID_VERSION_CODE` in `backend/app/version.py` op diezelfde
   `versionCode`, en breng de serverversie uit zoals hierboven.

## Technisch onderhoud

Voor installatie, opstarten, de pincode van de beheerder en back-ups: zie
`README.md` in de hoofdmap van het project. Voor de telefoon-app: zie
`android/webview-app/README.md`.
