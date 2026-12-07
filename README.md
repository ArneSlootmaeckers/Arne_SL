# Toelatingssysteem veiligheidssprong

Softwaresysteem voor de veiligheidssprong-attractie: bezoekers scannen hun
bandje bij elke test- of oefensprong, de host beoordeelt de sprong met
groen/rood, en datzelfde hostscherm toont meteen ook of de bezoeker naar
de Ski Jump mag — geen apart scherm bij de Ski Jump zelf nodig. Zie de
statuslogica in hoofdstuk 2 van de opdracht (of
`backend/app/domain/status.py`) voor de volledige regels.

## Overzicht

- **Backend**: Python (FastAPI) + SQLite, met de volledige statuslogica in
  één pure module (`backend/app/domain/status.py`, zonder I/O — dus
  volledig unit-testbaar).
- **Frontend**: twee eenvoudige HTML/CSS/JS-schermen, meegeserveerd door
  dezelfde backend:
  - `/host/` — hostscherm: testsprong beoordelen én de Ski Jump-toegang
    (elke scan die meteen op GESLAAGD/NIET_GESLAAGD uitkomt, stuurt ook
    het hekje aan en logt de toegangscontrole). Dit is de standaard
    startpagina (`/` verwijst hiernaar door).
  - `/admin/` — beheerscherm voor bevoegd personeel, bereikbaar via de
    knop **"Beheer"** rechtsboven op het hostscherm (of rechtstreeks op
    `/admin/`)
- **Geen internetverbinding nodig**: alles draait lokaal op één server
  (mini-pc of Raspberry Pi) binnen het park-netwerk.

## Vereisten

- **Windows met de installer:** niets. De installer brengt zijn eigen
  Python mee; een internetverbinding is wel nodig tijdens de installatie
  (om de onderdelen van de server op te halen).
- **Linux/macOS, of `setup.ps1`:** Python 3.12 of hoger.

## Installatie

**Windows**: dubbelklik **`Toelatingssysteem-Setup.exe`** (zie
[installer/](installer/)) en doorloop de wizard — Volgende, Volgende,
Installeren. Dit is een echte Windows-installer, geen script: hij
brengt zijn eigen Python mee (Python hoeft dus niet vooraf op de pc te
staan), zet de virtuele omgeving en dependencies op, stelt de firewall in,
en plaatst de bureaubladsnelkoppeling, allemaal automatisch. Omdat het een
gecompileerd programma is (geen `.ps1`-bestand), heeft hij geen last van
PowerShell's execution policy — een script kan Windows na een download
soms stilzwijgend blokkeren, een installer niet.

Deze `.exe` wordt niet in git bijgehouden (het is een bouwresultaat); zie
[installer/README.md](installer/README.md) om hem zelf te (her)bouwen, of
vraag de laatst gebouwde versie op.

Geen zin in de installer, of liever een script dat je zelf kan aanpassen?
Rechtsklik `setup.ps1` → **"Uitvoeren met PowerShell"** doet exact
hetzelfde, maar heeft wel een eigen Python 3.12+ op de pc nodig (met
"Add python.exe to PATH" aangevinkt) en loopt, als losstaand script, het
hierboven genoemde execution-policy-risico.

**Linux/macOS/Raspberry Pi**:

```bash
./install.sh
```

Dit maakt een virtualenv aan in `backend/.venv` en installeert de
dependencies.

Voor een permanente installatie op een Linux-server kan
`deploy/toelatingssysteem.service` als systemd-service gebruikt worden:

```bash
sudo cp -r . /opt/toelatingssysteem
cd /opt/toelatingssysteem && ./install.sh
sudo useradd --system --home /opt/toelatingssysteem toelating
sudo chown -R toelating:toelating /opt/toelatingssysteem
sudo cp deploy/toelatingssysteem.service /etc/systemd/system/
sudo systemctl enable --now toelatingssysteem
```

## Opstarten

**Eén commando** (na installatie):

```bash
./start.sh
```

De server luistert op twee poorten:

- **`https://<server-ip>:8000/`** voor de telefoons en de rest van het
  netwerk. Opent rechtstreeks het hostscherm; het beheerscherm
  (`.../admin/`) is bereikbaar via de knop **"Beheer"** rechtsboven. Een
  gewone browser toont hier eerst een certificaatwaarschuwing: dat is
  normaal (zie "Beveiliging" hieronder), de telefoon-app niet.
- **`http://127.0.0.1:8001/`** enkel op de server-pc zelf (niet bereikbaar
  vanaf het netwerk), zonder certificaatwaarschuwing. De
  bureaubladsnelkoppeling gebruikt deze.

### Bureaubladsnelkoppeling (Windows)

Voor gebruik op de pc zelf: dubbelklikken en meteen in de app zitten.
De installer (of `setup.ps1`) zet de snelkoppeling automatisch klaar.

Dubbelklik de snelkoppeling "Toelatingssysteem" op het bureaublad: de
server start onzichtbaar op de achtergrond en het **startscherm van de pc**
opent (`/pc/`): groot **"Het systeem draait"** en "Je hoeft hier niets in
te geven", met daaronder **Naar beheer (pincode nodig)**. Zo is duidelijk
dat het systeem al draait: de pincode is enkel nodig om iets te beheren,
niet om het systeem te starten. Eronder staat de toestand van de **kiosk**
(laatste contact of de fout) en de **telefoons** (aantal gekoppeld, laatst
actief), via `GET /api/pc/status`: geen pincode nodig, maar enkel vanaf de
pc zelf (127.0.0.1), en zonder spelers of namen. Antwoordt de server niet
meer, dan wordt het rood: "Het systeem reageert niet". Op de pc zelf gaan de terugknoppen
van het beheerscherm naar dit startscherm (er is daar geen hostscherm). In de
taakbalk staat dan **één venster**: een gewoon, verplaatsbaar
browservenster zonder adresbalk of tabbladen (Chrome of Edge in
`--app`-modus; is geen van beide geïnstalleerd, dan een gewone
browsertab).

Achter de schermen start de snelkoppeling `backend\desktop.py` met
`pythonw.exe`, Python zonder consolevenster. Wat de server meldt, komt in
`data\logs\server.log` (enkel meldingen en fouten; het vorige logbestand
blijft bewaard als `server.vorige.log`). Lukt het starten niet, dan
toont Windows een foutmelding met de verwijzing naar dat bestand.

**Venster gesloten?** Dan blijft de server gewoon draaien, zodat de
telefoons blijven werken. Dubbelklik opnieuw op de snelkoppeling om het
venster weer te openen.

De telefoon-app zoekt de pc normaal zelf op het netwerk (zie
`android/webview-app/README.md`). Lukt dat niet, dan staat het adres om in
te vullen (IP-adres van de pc + poort, bv. `10.18.0.155:8000`) op het
tabblad **"Systeem"** van het beheerscherm, onder "Verbinden met de
telefoon-app" — geen `ipconfig` meer nodig.

### Stoppen

`Ctrl+C` in het terminalvenster van de server (op Linux), of de knop
**"Applicatie afsluiten"** op het tabblad **"Systeem"** van het
beheerscherm (enkel voor de beheerder). Dat sluit de server netjes af —
geen `kill -9` of een venster gewoon wegklikken nodig.

Via de bureaubladsnelkoppeling sluit het app-venster daarbij ook
automatisch mee: het venster draait in een eigen browserprofiel, en
`desktop.py` sluit elk browserproces met dat profiel zodra de server
stopt. Werkt enkel met Chrome of Edge; was geen van beide gevonden, dan
moet de gewone browsertab handmatig gesloten worden.

### Startscherm-icoon op Android/tablet

Het hostscherm heeft een `manifest.json` met naam, logo en kleuren. Om er
een icoon van te maken op een Android-toestel:

1. Open `https://<server-ip>:8000/` in Chrome (en aanvaard de
   certificaatwaarschuwing).
2. Tik op het menu (⋮, rechtsboven) → **"Toevoegen aan startscherm"**.

Dit geeft een icoon met het Sparkx-logo op het startscherm. Omdat Chrome
het zelfgemaakte certificaat niet vertrouwt, blijft de adresbalk zichtbaar
bovenaan, en het toestel moet net als de app gekoppeld worden.

Voor een echte, installeerbare Android-app (eigen icoon, geen adresbalk,
volledig scherm)
zonder die beperking, zie **[`android/webview-app/`](android/webview-app/README.md)**
— toont hetzelfde host-/beheerscherm, gebouwd met Android Studio; de server
blijft wel op een pc draaien. Er is daarnaast een gepauzeerde, veel grotere
native herbouw in Kotlin (volledig standalone, helemaal geen aparte pc nodig)
— zie [`android/README.md`](android/README.md) voor de status daarvan.

## Pincode van de beheerder instellen

Het systeem kent drie groepen, elk met **één eigen pincode** en zonder
namen (er worden geen personeelsgegevens bewaard):

| Groep | Mag op het beheerscherm |
|---|---|
| **Beheerder** | Alles: ook pincodes instellen, telefoons koppelen en de applicatie afsluiten |
| **Vaste medewerkers** | Spelers bekijken en hun status aanpassen (ook met het potloodje op het hostscherm), logs, dagoverzicht |
| **Studenten** | Spelers van vandaag bekijken (niet aanpassen) |

De pincodes van vaste medewerkers en studenten stelt de beheerder in op
het tabblad **"Pincodes"**. De pincode van de beheerder zelf stel je de
eerste keer in tijdens de installatie, of met een apart script. Dat script
dient ook om weer binnen te raken als niemand de pincode van de beheerder
nog weet:

```bash
cd backend
source .venv/bin/activate
python3 create_admin.py
```

Dit vraagt om een pincode van minstens 6 tekens (die nooit in platte tekst
wordt opgeslagen, enkel gehasht). Accounts met een naam uit een vroegere
versie krijgen bij de volgende start automatisch het label van hun groep in
plaats van die naam.

## Beveiliging

- **Versleuteld verkeer (https).** Bij de eerste start maakt de server zelf
  een certificaat aan in `data/tls/` (geen internet of
  certificaatautoriteit nodig). Niemand op het netwerk kan zo meelezen of
  berichten aanpassen. De telefoon-app vertrouwt het certificaat dat hij de
  eerste keer ziet, en daarna enkel nog precies dat ene: een ander toestel
  dat zich voordoet als de server, wordt geweigerd. **Laat `data/tls/`
  daarom staan** (ook bij een herinstallatie of verhuis naar een andere
  pc); anders toont elke telefoon "Server niet vertrouwd" en moet die het
  nieuwe certificaat eerst vertrouwen via de instellingen van de app. Ter
  controle staat een korte certificaatcode op het tabblad **"Systeem"**,
  en dezelfde code in de instellingen van de app.
- **Enkel gekoppelde toestellen mogen scannen.** Een nieuw toestel toont
  bij het openen van het hostscherm een koppelscherm. Een admin maakt op
  het tabblad **"Systeem"** een koppelcode aan (6 cijfers, 10 minuten
  geldig, voor één toestel); het toestel krijgt daarmee een eigen geheime
  sleutel. Zonder die sleutel weigert de server elke scan en elk oordeel.
  Een verloren toestel ontkoppel je op hetzelfde tabblad.
- **Dicht voor het internet**, met twee sloten. De server weigert zelf elk
  verzoek vanaf een internetadres: enkel toestellen op het eigen netwerk
  (`10.x`, `172.16-31.x`, `192.168.x`, ...) komen binnen. En de installer
  zet een Windows-firewallregel (`firewall.ps1`) die poort 8000 dicht houdt
  voor internetadressen, ook als iemand per ongeluk een poort op de router
  openzet. Kon de installer de firewall niet instellen (geen
  beheerdersrechten), voer `firewall.ps1` dan als administrator uit.
- **Geen personeelsgegevens**: geen namen, enkel één pincode per groep
  (zie "Pincode van de beheerder instellen"). De logs tonen welke groep
  iets deed.
- **Pincodes van minstens 6 tekens**, en na 5 foute pincodes (of
  koppelcodes) vanaf hetzelfde toestel is dat toestel 5 minuten
  geblokkeerd. Oudere, kortere pincodes blijven werken, maar het
  beheerscherm vraagt dan om ze te vervangen.

## Koppeling met de Lemon-kiosk

Elke experience heeft een kiosk met de lobbyservice van Lemon. Bezoekers
scannen daar hun bandje; zodra de experience start, komen de spelers van
die sessie vanzelf op het hostscherm, met voornaam, de eerste letter van
de achternaam en (als die laadt) de foto. Zijn er meerdere spelers, dan
kiest de host wie er springt. Een bandje scannen op de telefoon blijft
ook gewoon werken.

De spelers komen op twee manieren binnen:

1. **Doorsturen (POST), standaard.** De kiosk stuurt de sessie naar
   `https://<IP van de pc>:8000/api/lemon/session`. Het juiste adres staat
   op **Beheer → Systeem**, kaart "Koppeling met de Lemon-kiosk". Enkel het
   ingestelde IP-adres van de kiosk mag dit; elk ander toestel wordt
   geweigerd. Let op: de server gebruikt een eigen certificaat; de kiosk
   moet dat aanvaarden.
2. **Ophalen (GET), fallback.** Komt het doorsturen niet door, vink dan
   "Spelers zelf ophalen" aan: de server vraagt de spelers dan zelf op via
   `http://<kiosk>:<poort>/players`.

**Instellen** (IP-adres en poort van de kiosk, ophalen aan/uit) doet de
beheerder op dezelfde kaart. Opslaan geldt meteen, zonder herstart, en
wordt bewaard in `data/lemon-kiosk.json`: het blijft dus staan bij een
update of herinstallatie, en gaat voor op de waarden in `config.yaml`
(die enkel gelden zolang er op het beheerscherm niets opgeslagen is).

**Gegevens (afspraak met IT van Sparkx).** Enkel de UUID van een speler
wordt bewaard: daarmee worden de pogingen en het resultaat bijgehouden, en
die staat in de logs in de kolom "Speler" (als korte code: de eerste 8
tekens). Naam, foto en de andere
gegevens blijven enkel in het geheugen zolang de sessie loopt (hoogstens
15 minuten) en worden nergens weggeschreven: niet in de database, niet in
de logs, niet in logbestanden of foutmeldingen. Geboortedatum en de
andere velden worden bij het inlezen meteen weggelaten. Een test
(`backend/tests/test_lemon.py`) controleert dit na een volledige sessie in
de database, de logs en de console.

Testen zonder kiosk: **Beheer → Systeem → Testspeler sturen** stuurt een
verzonnen speler naar elk gekoppeld hostscherm.

Komt er niets door? Onder **Laatste contact met de kiosk** op dezelfde
kaart staat elke poging van de kiosk, ook een geweigerde (verkeerd adres,
geen kiosk ingesteld, ongeldige gegevens met het veld dat niet klopt),
zonder namen of andere ontvangen gegevens. Dezelfde meldingen staan in
`data/logs/server.log`.

Een speler verschijnt op elk gekoppeld hostscherm tegelijk. Krijgt hij op
één toestel een oordeel, dan vervalt hij op de andere, zodat hij nooit
twee keer beoordeeld wordt.

**De game stoppen.** Na GESLAAGD of GEFAALD, en na **"Geen sprong /
annuleer"**, stuurt de server een stopbericht naar de kiosk:
`POST http://<kiosk>:<poort>/scores` met
`{"sessionId": …, "players": [{"id": <UUID>, "score": 0}]}`. Lemon stopt
daarmee de game van die speler. Nooit het resultaat (of iemand mag
springen), en maar één keer per speler. Bij annuleren wacht de server tot
de speler op geen enkel ander hostscherm meer openstaat (daar kan hij nog
beoordeeld worden). Een fout staat op Beheer → Systeem.

## Enkel via de kiosk

Spelers komen **enkel binnen via de Lemon-kiosk**. Bandjes scannen met de
telefoon (NFC), met een losse lezer of via een simulatiepaneel kan niet
meer: het hostscherm heeft geen lezer meer, de Android-app vangt een
bandje tegen de telefoon op en negeert het, en de server weigert op
`/api/host/scan` elk ID dat niet van de kiosk kwam ("Spelers komen enkel
binnen via de kiosk."). Zie `LemonInbox.is_kiosk_player` in
`backend/app/services/lemon_service.py`. Een speler kan geopend worden
zolang hij nog geen oordeel kreeg; voor een volgende poging scant hij
opnieuw aan de kiosk.

**Spelers van vandaag (beheerscherm).** Het eerste tabblad, **Spelers**,
toont wie vandaag aan de beurt kwam: het uur, een korte code (eerste 8
tekens van de UUID), de status en de telefoon (`GET
/api/admin/players/today`, ook voor studenten). Een klik toont de
geschiedenis en (vaste medewerkers, beheerder) het formulier om de status
aan te passen. Er wordt daarvoor niets nieuws bewaard: de lijst leest enkel
het logboek en de dagstatus, dus ook geen namen. Een handmatige wijziging
vraagt altijd een **reden** (zowel hier als met het potloodje).

**Status aanpassen op het hostscherm (potloodje).** Omdat bandjes niet
meer gescand worden, past een vaste medewerker (of de beheerder) de
status van de getoonde speler aan met het potloodje rechtsonder op het
hostscherm: nieuwe status, een reden (verplicht), en de pincode van de
groep. Dat gaat naar `POST /api/host/status` (gekoppeld toestel + pincode;
geen login, geen sessie, zelfde blokkering na 5 foute pogingen; studenten
worden geweigerd met 403 — nooit 401, want dat betekent op het hostscherm
"niet gekoppeld"). Openstaande scans van die speler vervallen; het
hostscherm opent hem daarna opnieuw met de nieuwe status. Gelogd als
HANDMATIGE_WIJZIGING met de groep en de telefoon.

Testen zonder kiosk: **Testspeler sturen** op Beheer → Systeem stuurt een
verzonnen speler naar elk gekoppeld hostscherm.

Om meteen wat testbandjes en demo-pincodes te hebben:

```bash
cd backend
source .venv/bin/activate
python3 seed.py
```

**Let op:** `seed.py` stelt vaste, publiek bekende pincodes in voor de
beheerder (`123456`), vaste medewerkers (`567890`) en studenten
(`135790`). Enkel gebruiken
voor demo/ontwikkeling, nooit op de echte parkserver.

## Configuratie

Alle instelbare waarden staan in één bestand, `backend/config.yaml`:

| Sleutel | Betekenis | Standaard |
|---|---|---|
| `timezone` | Tijdzone voor de dagwissel | `Europe/Brussels` |
| `port` | Poort voor de telefoons en het netwerk (https) | `8000` |
| `local_port` | Poort voor het beheerscherm op de server-pc zelf (http, enkel `127.0.0.1`) | `8001` |
| `tls_dir` | Map met het eigen https-certificaat (laten staan!) | `../data/tls` |
| `lemon_kiosk_host` | IP-adres van de Lemon-kiosk; enkel dit adres mag spelers doorsturen (leeg = koppeling uit). Liever op Beheer → Systeem instellen: dat gaat voor | `""` |
| `lemon_kiosk_port` | Poort van de kiosk voor het ophalen (GET) | `4100` |
| `lemon_poll_enabled` | Spelers zelf ophalen bij de kiosk (fallback als doorsturen niet werkt) | `false` |
| `lemon_poll_interval_seconds` | Hoe vaak de spelers opgehaald worden | `2` |
| `extra_allowed_networks` | Bijkomende netwerken die de server mogen bereiken, enkel nodig als het parknetwerk intern internetadressen gebruikt (bv. `["203.0.113.0/24"]`) | `[]` |
| `scan_timeout_seconds` | Niet meer gebruikt: niets op het hostscherm verloopt nog vanzelf (de host kiest altijd zelf) | `60` |
| `session_inactivity_timeout_seconds` | Auto-uitloggen na inactiviteit (beheer) | `120` |
| `log_retention_days` | Bewaartermijn van logs | `365` |
| `polling_interval_seconds` | Hoe vaak schermen de server pollen | `3` |
| `cushion_sensor_enabled` | Uitbreidingspunt "kussen vrij"-sensor (buiten scope) | `false` |
| `gate_controller` | Implementatie voor het hekje (enkel `dummy` beschikbaar) | `dummy` |
| `database_path` | Locatie van het SQLite-bestand | `../data/toelating.db` |
| `maintenance_interval_hours` | Hoe vaak logs opgeruimd en een back-up gemaakt wordt | `24` |
| `backup_dir` | Map voor automatische back-ups | `../data/backups` |
| `backup_retention_days` | Bewaartermijn van automatische back-ups | `30` |

Herstart de server na een wijziging.

## Tests

```bash
cd backend
source .venv/bin/activate   # indien geïnstalleerd via install.sh
python3 -m pytest
```

Dit draait alle unit- en integratietests: de volledige statuslogica
(overgangen, dagwissel inclusief zomer-/wintertijd), de scan-/oordeelflow
(geen tijdslimiet op een oordeel, een nieuwe scan vervangt een
openstaande), pincodes en rollen, de blokkering na foute pogingen, het
koppelen van toestellen, handmatige wijzigingen met logging, en een integratietest die een volledige dag met
meerdere bezoekers simuleert.

## Back-up maken van de database

**Dit gebeurt automatisch.** De server maakt zelf een back-up in
`data/backups/` — meteen bij het opstarten, en daarna elke
`maintenance_interval_hours` (standaard elke 24 uur), via SQLite's eigen
back-up-API. Dat is veilig terwijl de server blijft draaien (de database
staat in WAL-modus; een gewone `cp` zou een inconsistente kopie kunnen
geven). Oudere back-ups worden na `backup_retention_days` automatisch
opgeruimd.

Wil je op elk moment ook zelf, meteen een back-up maken (bv. vlak voor een
update)? Gebruik hetzelfde ingebouwde commando van SQLite:

```bash
sqlite3 data/toelating.db ".backup data/backups/backup-$(date +%Y%m%d-%H%M%S).db"
```

## Migreren naar een andere pc

**Windows, met de installer (eenvoudigst):**

1. **Sluit de server af** op de oude pc (knop **"Applicatie afsluiten"**
   op tabblad "Systeem" van het beheerscherm, of Ctrl+C).
2. Zet **`Toelatingssysteem-Setup.exe`** op de nieuwe pc (USB-stick,
   netwerkschijf, OneDrive — wat je toepasselijk vindt) en voer hem uit.
   Dit zet een volledig nieuwe, werkende installatie op (eigen Python,
   virtuele omgeving, dependencies, firewall, bureaubladsnelkoppeling) in
   `%LOCALAPPDATA%\Toelatingssysteem`.
3. **Bestaande gegevens (bandjes, logs, medewerkers) meenemen?** Kopieer
   de map `data\` van de oude installatie over die van de nieuwe
   (dezelfde locatie, `%LOCALAPPDATA%\Toelatingssysteem\data`) en herstart
   de server. Geen eigen `data\` meegenomen? Stel dan de pincode van de beheerder in
   (zie hierboven) voor je kan inloggen op het beheerscherm. `data\`
   bevat ook het certificaat (`data\tls\`): wie die meeneemt, hoeft de
   telefoons niet opnieuw het certificaat te laten vertrouwen.

**Handmatig (Linux/macOS, of Windows zonder de installer):**

1. Sluit de server af op de oude pc (zie hierboven).
2. Kopieer de volledige projectmap naar de nieuwe pc, maar **sla
   `backend/.venv` over**: die virtualenv bevat absolute paden naar de
   Python-installatie van de oude pc en werkt niet op een andere machine
   (staat sowieso niet in git, dus ook niet in een zip via
   `git archive`). Bestaande gegevens behouden? Neem `data/` mee; anders
   sla je die ook over.
3. Op de nieuwe pc: zorg dat Python 3.12+ geïnstalleerd is, en voer de
   installatie opnieuw uit (`./install.sh`, of op Windows `setup.ps1`).
4. Geen eigen `data/` meegenomen? Stel de pincode van de beheerder in.

## Mappenstructuur

```
backend/
  app/
    domain/       # pure statuslogica (status.py, calendar.py) — geen I/O
    services/      # scan-/oordeelflow, toegang, auth, pincodes per groep, logs, rapport
    hardware/       # hekje- en kussen-sensor-abstracties (dummy-implementaties)
    api/             # FastAPI-routes
  tests/             # unit- en integratietests
  run.py             # serverlauncher: https op 8000 + lokale http op 8001 (start.sh/systemd draaien dit)
  desktop.py         # Windows: server zonder consolevenster + het app-venster (de snelkoppeling start dit)
  seed.py            # demo-seed (testbandjes + demo-pincodes per groep)
  create_admin.py    # pincode van de beheerder instellen
  config.yaml
frontend/
  host/    # hostscherm: testsprong + Ski Jump-toegang in één, standaard startpagina (/, /host/)
  admin/   # beheerscherm, bereikbaar via de knop "Beheer" op het hostscherm (/admin/)
  shared/  # gedeelde JS/CSS + logo/favicons: lezer-abstractie, API-client, basisstijl
docs/
  handleiding-host.md
  handleiding-beheer.md
installer/
  Toelatingssysteem-Setup.nsi         # NSIS-bronbestand voor de Windows-installer
  build.sh                            # bouwt Toelatingssysteem-Setup.exe (niet in git)
  README.md                           # hoe (her)bouwen
data/      # SQLite-bestand, back-ups en het https-certificaat (niet in git)
install.sh                          # installatie (Linux/macOS/WSL)
setup.ps1                           # installatie + bureaubladsnelkoppeling (Windows, alternatief script)
firewall.ps1                        # Windows-firewall: poort 8000 enkel voor het eigen netwerk (installer voert dit uit)
start.sh                            # server starten (Linux/macOS/WSL)
start-app.bat                       # zelfde als de snelkoppeling, voor wie liever een .bat gebruikt (Windows)
```

## Uitbreidingspunten

- **Echt hekje**: een nieuwe implementatie van `GateController` in
  `backend/app/hardware/gate_controller.py`, geselecteerd via
  `gate_controller` in `config.yaml`.
- **Aparte toegangscontrole bij de Ski Jump**: momenteel doet het
  hostscherm de volledige toegangscontrole (er is geen fysiek aparte
  ingang). De backend-API `POST /api/gate/scan` bestaat wel nog los
  (getest in `backend/tests/test_gate_access.py`) voor het geval er later
  toch een apart scherm/lezer bij de Ski Jump zelf nodig is.
- **"Kussen vrij"-sensor** (buiten scope, sectie 10 van de opdracht): de
  interface staat klaar in `backend/app/hardware/cushion_sensor.py`
  (`DummyCushionSensor` geeft nu altijd "vrij" terug), met een
  `cushion_sensor_enabled`-vlag in `config.yaml` — nog nergens aan gekoppeld.
