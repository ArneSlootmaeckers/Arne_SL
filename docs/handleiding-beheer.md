# Handleiding — beheerscherm (bevoegd personeel)

Het beheerscherm draait op de **pc**. Dubbelklik op de snelkoppeling
"Toelatingssysteem" op het bureaublad: het systeem start en er opent één
venster met **"Het systeem draait"**. Dan is alles klaar: de telefoons en
de kiosk werken, en **je hoeft daar niets in te geven**. De telefoons van
de hosts tonen het hostscherm (zie `handleiding-host.md`).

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
**"Profiel"** rechtsboven op het hostscherm.

Log in met de pincode van je groep. Er zijn drie groepen, elk met één
pincode, en het systeem bewaart geen namen:

| Groep | Ziet en mag |
|---|---|
| **Beheerder** | Alle tabbladen: ook Pincodes en Systeem |
| **Vaste medewerkers** | Bandje (opzoeken én corrigeren), Logs, Dagoverzicht |
| **Studenten** | Enkel Bandje: opzoeken, niet aanpassen |

Na **5 foute pincodes** na elkaar is dat toestel **5 minuten geblokkeerd**
(zo valt een pincode niet te raden); wacht dan en probeer opnieuw. Na
**2 minuten inactiviteit** log je automatisch uit. Rechtsboven zie je je
groep; met het **uitlog-icoontje** ernaast log je af, en **← Host** opent
het hostscherm.

## Tabblad "Bandje"

Typ het bandje-ID (de UUID van de speler, zoals in de logs) in en klik op
**Bekijk**. Scannen kan niet meer: spelers komen enkel via de kiosk.

**Staat de speler nu op het hostscherm?** Dan is het **potloodje**
rechtsonder op het hostscherm sneller: daar past een vaste medewerker de
status meteen aan met de pincode van de vaste medewerkers (zie
`handleiding-host.md`, "Status aanpassen").

- Je ziet de huidige status en de **geschiedenis van vandaag** (alle scans,
  oordelen en wijzigingen voor dit bandje).
- Onder **"Status handmatig zetten"** kies je een van de vier statussen:
  **Nog niet gesprongen**, **Herkansing**, **Geslaagd** of **Niet
  geslaagd**, en klik je op **Toepassen**. Vul altijd een **reden** in —
  dit wordt gelogd samen met je groep en de oude/nieuwe status. Studenten
  zien dit deel niet: zij kunnen een bandje enkel opzoeken. Gebruik dit
  enkel om een fout van de host te corrigeren, niet als vervanging voor een
  echte beoordeling bij de testsprong.

## Tabblad "Logs"

Filter op datum, bandje-ID, groep en/of type gebeurtenis, en klik
**Zoek**. De kolom **Groep** toont welke groep iets deed. De kolom **Bron** toont welke telefoon iets deed: de naam die op
die telefoon ingesteld is (bv. "Host 1"), of anders een code zoals
"toestel-a8f3k2". Met **Exporteer CSV** download je precies de gefilterde lijst als
CSV-bestand, bijvoorbeeld voor een incidentonderzoek of rapportage.

## Tabblad "Dagoverzicht"

Kies een datum en klik **Toon** voor het aantal testsprongen, hoeveel
daarvan geslaagd/herkansing/niet geslaagd waren, het aantal oefensprongen,
en de gemiddelde tijd tussen twee sprongen bij de testsprong die dag.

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

**Verbinden met de telefoon-app** toont het adres van de pc (bv.
`10.18.0.155:8000`). Normaal vindt de telefoon-app de pc vanzelf; lukt dat
niet, vul dan dit adres in bij de instellingen van de app (op de telefoon
10 seconden ergens op het scherm drukken). Wissel je van netwerk, klik dan
op **Vernieuwen**. Daaronder staat de **certificaatcode** (bv. `A6A9 E891
DBC2 04C5`): de app toont dezelfde code bij haar instellingen. Zo kan je
nakijken dat een telefoon echt met deze pc praat.

**Koppeling met de Lemon-kiosk** toont of de kiosk spelers doorstuurt:
het ingestelde adres van de kiosk, of het ophalen (fallback) aan staat, en
wanneer de laatste spelers binnenkwamen. Het adres om aan Lemon door te
geven staat er ook. Met **Testspeler sturen** verschijnt een verzonnen
speler op elk gekoppeld hostscherm, om te testen zonder kiosk.

**De kiosk instellen**: vul het **IP-adres** van de kiosk in (te krijgen van
IT, bv. `10.12.0.170`) en de **poort** (normaal `4100`), en klik
**Opslaan**. Dat geldt meteen, zonder herstart, en blijft staan bij updates.
Vink **Spelers zelf ophalen** aan als het doorsturen door de kiosk niet
lukt. Een leeg IP-adres zet de koppeling uit.

Onder **Laatste contact met de kiosk** staat elke poging van de kiosk sinds
het systeem startte, ook als die geweigerd werd: wanneer, van welk adres,
en wat er gebeurde. Zo zie je waar het misloopt:
- **Leeg**, terwijl er een experience startte: de kiosk bereikt deze pc
  niet. Kijk na of Lemon het adres op deze kaart gebruikt, of zet het
  ophalen (GET) aan.
- **"Geweigerd: komt van …"**: de kiosk stuurt vanaf een ander adres dan
  ingesteld. Pas het IP-adres van de kiosk aan, of vraag IT waarom het
  adres verandert.
- **"Geweigerd: geen kiosk ingesteld"**: vul het IP-adres van de kiosk in.
- **"Ongeldige gegevens (…)"**: de kiosk stuurt een ander formaat; tussen
  haakjes staat welk veld niet klopt (nooit de gegevens zelf).

**Gekoppelde toestellen**: enkel telefoons die je hier gekoppeld hebt,
mogen bandjes scannen en een oordeel geven.
- **Nieuwe koppelcode** toont een code van 6 cijfers, 10 minuten geldig,
  voor één telefoon. Typ die in op de telefoon, in het scherm "Toestel
  koppelen". Klik daarna op **Vernieuwen** om de telefoon in de lijst te
  zien.
- De lijst toont elke gekoppelde telefoon, wanneer hij gekoppeld werd en
  wanneer hij laatst iets deed.
- **Ontkoppelen**: de telefoon kan meteen niets meer (bv. bij verlies of
  diefstal). Opnieuw gebruiken kan pas met een nieuwe koppelcode.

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
3. Geef de telefoon een naam: 10 seconden drukken → onder **Dit toestel**
   de naam invullen (bv. "Host 1") → **Opslaan**. Zo zie je in de logs
   welke telefoon wat gedaan heeft. Geef elke telefoon een andere naam.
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
