import { ADMIN_TOKEN_KEY, ApiError, api, startHealthPolling } from "../shared/api.js";
import { enhanceSelect } from "./picker.js";

// Op de pc zelf (de snelkoppeling opent http://127.0.0.1:...) is er geen
// hostscherm: de terugknoppen gaan daar naar het startscherm van de pc.
if (["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)) {
  for (const link of document.querySelectorAll('a[href="../host/"]')) {
    link.href = "../pc/";
    link.textContent = "← Startscherm";
  }
}

const POLLING_INTERVAL_MS = 3000;
// Mirrors config.yaml's session_inactivity_timeout_seconds default; the
// server is authoritative (a 401 always triggers logout regardless), this
// just makes the UI itself drop back to the login screen at the same pace.
const INACTIVITY_TIMEOUT_MS = 120_000;
const INACTIVITY_CHECK_INTERVAL_MS = 5000;

const EMPLOYEE_LABEL_KEY = "toelating_admin_employee";

// Zelfde woorden als op het hostscherm.
const STATUS_INFO = {
  NOG_NIET_GESPRONGEN: { kleur: "groen", tekst: "1e poging", kort: "1e poging" },
  HERKANSING: { kleur: "oranje", tekst: "2e poging – laatste kans", kort: "2e poging" },
  GESLAAGD: { kleur: "groen", tekst: "Geslaagd", kort: "Geslaagd" },
  NIET_GESLAAGD: { kleur: "rood", tekst: "Vandaag niet meer toegestaan", kort: "Niet meer toegestaan" },
};

const EVENT_LABELS = {
  SCAN: "Geopend", // een speler van de kiosk werd geopend op het hostscherm
  OORDEEL: "Oordeel",
  OEFENSPRONG: "Gesprongen (al geslaagd)", // Ski Jump of cliff jump
  GEANNULEERD: "Geen sprong",
  TIME_OUT: "Time-out",
  TOEGANG_SKI_JUMP: "Toegang Ski Jump",
  HANDMATIGE_WIJZIGING: "Handmatige wijziging",
  INLOGGEN: "Inloggen",
  INLOGGEN_MISLUKT: "Inloggen mislukt",
  INLOGGEN_GEBLOKKEERD: "Inloggen geblokkeerd (te veel foute pincodes)",
  UITLOGGEN: "Uitloggen",
  PINCODE_INGESTELD: "Pincode ingesteld",
  GROEP_UITGEZET: "Groep uitgezet",
  KOPPELCODE_AANGEMAAKT: "Koppelcode aangemaakt",
  TOESTEL_GEKOPPELD: "Toestel gekoppeld",
  TOESTEL_ONTKOPPELD: "Toestel ontkoppeld",
  KOPPELEN_MISLUKT: "Koppelen mislukt",
  KOPPELEN_GEBLOKKEERD: "Koppelen geblokkeerd (te veel foute codes)",
  KIOSK_INGESTELD: "Kiosk ingesteld",
  LEMON_SESSIE: "Spelers van de kiosk",
  SYSTEEM_AFSLUITEN: "Systeem afgesloten",
  UPDATE_GESTART: "Update gestart",
  UPDATE_INSTELLING: "Automatisch bijwerken gewijzigd",
};

const VERDICT_LABELS = { GROEN: "geslaagd", ROOD: "gefaald" };
const ANNULEER_REDENEN = {
  "nieuwe scan zonder oordeel": "volgende speler kwam binnen",
  "al afgehandeld op ander toestel": "al afgehandeld op een andere telefoon",
};

/** "SOME_CODE" -> "Some code", voor codes die (nog) geen eigen label hebben. */
function humanize(code) {
  const text = String(code).replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function eventLabel(eventType) {
  return EVENT_LABELS[eventType] ?? humanize(eventType);
}

// Bronnen die geen telefoon zijn, in gewone taal. "admin" zonder meer komt
// uit oudere logs (toen pc en telefoon nog niet apart stonden).
const SOURCE_LABELS = {
  "admin-pc": "Beheer (pc)",
  "admin-telefoon": "Beheer (telefoon)",
  admin: "Beheer",
  "lemon-kiosk": "Kiosk",
  host: "Hostscherm (niet gekoppeld)",
};

/** Naam van de telefoon ("Host 1") als die ingesteld is, anders wie het was. */
function sourceLabel(event) {
  return event.device_name || SOURCE_LABELS[event.source] || event.source;
}

/** {"oude_status": "HERKANSING", "reden": "..."} -> "oude status: Herkansing · reden: ..."
 * Vrije tekst (zoals een reden) blijft ongewijzigd; enkel gekende codes worden vertaald. */
function formatDetail(detail) {
  if (!detail) return "";
  return Object.entries(detail)
    .map(([key, value]) => {
      let text;
      if (value === null || value === undefined) text = "—";
      else if (typeof value === "boolean") text = value ? "ja" : "nee";
      else if (STATUS_INFO[value]) text = STATUS_INFO[value].tekst;
      else if (VERDICT_LABELS[value]) text = VERDICT_LABELS[value];
      else text = String(value);
      return `${key.replaceAll("_", " ")}: ${text}`;
    })
    .join(" · ");
}

function statusText(code) {
  return STATUS_INFO[code]?.kort ?? code ?? "—";
}

// Testspeler van Beheer → Systeem: herkenbaar begin van de UUID (zelfde als
// TEST_PLAYER_PREFIX in backend/app/services/lemon_service.py).
const TEST_PLAYER_PREFIX = "00000000-0000-4000-8000-";

function isTestPlayer(id) {
  return Boolean(id) && id.startsWith(TEST_PLAYER_PREFIX);
}

/** Korte, leesbare code van een speler: de eerste 8 tekens van zijn UUID.
 * Volstaat om spelers van één dag uit elkaar te houden. Een testspeler
 * heet gewoon "TEST". */
function shortCode(id) {
  if (!id) return "";
  if (isTestPlayer(id)) return "TEST";
  return /^[0-9a-f]{8}-/i.test(id) ? id.slice(0, 8).toUpperCase() : id;
}

/** Wat er gebeurde, in gewone taal (bv. "Gefaald: 1e poging → 2e poging"). */
function describeEvent(event) {
  const d = event.detail || {};
  switch (event.event_type) {
    case "SCAN":
      return statusText(d.status);
    case "OORDEEL": {
      const verdict = d.verdict === "GROEN" ? "Geslaagd" : "Gefaald";
      return `${verdict}: ${statusText(d.oude_status)} → ${statusText(d.nieuwe_status)}`;
    }
    case "HANDMATIGE_WIJZIGING":
      return `${statusText(d.oude_status)} → ${statusText(d.nieuwe_status)}${d.reden ? ` · reden: ${d.reden}` : ""}`;
    case "GEANNULEERD":
      return d.reden ? (ANNULEER_REDENEN[d.reden] ?? d.reden) : "";
    case "TOEGANG_SKI_JUMP":
      return d.toegestaan ? "Mag naar de Ski Jump" : "Mag niet naar de Ski Jump";
    case "OEFENSPRONG":
      return "Ski Jump of cliff jump";
    case "TIME_OUT":
      return "Verlopen zonder bevestiging";
    case "LEMON_SESSIE":
      return `${d.spelers} speler(s) · ${LEMON_VIA_LABELS[d.via] ?? d.via}`;
    default:
      return formatDetail(event.detail);
  }
}

/** Tabelrij via textContent, zodat tekst uit de logs (bandje-ID's, redenen)
 * nooit als HTML geïnterpreteerd wordt. */
function tableRow(cells) {
  const row = document.createElement("tr");
  for (const value of cells) {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(cell);
  }
  return row;
}

const els = {
  banner: document.getElementById("connection-banner"),
  loginView: document.getElementById("login-view"),
  adminView: document.getElementById("admin-view"),
  loginForm: document.getElementById("login-form"),
  pincodeInput: document.getElementById("pincode-input"),
  loginError: document.getElementById("login-error"),
  userLabel: document.getElementById("user-label"),
  logoutBtn: document.getElementById("logout-btn"),
  tabButtons: [...document.querySelectorAll(".tab-btn")],
  tabPanels: {
    bandje: document.getElementById("tab-bandje"),
    logs: document.getElementById("tab-logs"),
    rapport: document.getElementById("tab-rapport"),
    pincodes: document.getElementById("tab-pincodes"),
    systeem: document.getElementById("tab-systeem"),
  },

  playersTableBody: document.querySelector("#players-table tbody"),
  playersEmpty: document.getElementById("players-empty"),
  playersRefreshBtn: document.getElementById("players-refresh-btn"),
  wristbandLookupForm: document.getElementById("wristband-lookup-form"),
  wristbandInput: document.getElementById("wristband-input"),
  wristbandResult: document.getElementById("wristband-result"),
  wristbandResultId: document.getElementById("wristband-result-id"),
  wristbandStatusBadge: document.getElementById("wristband-status-badge"),
  overrideCard: document.getElementById("override-card"),
  overrideForm: document.getElementById("override-form"),
  overrideStatus: document.getElementById("override-status"),
  overrideReason: document.getElementById("override-reason"),
  overrideMessage: document.getElementById("override-message"),
  wristbandHistoryBody: document.querySelector("#wristband-history-table tbody"),

  logsFilterForm: document.getElementById("logs-filter-form"),
  logsFilterDate: document.getElementById("logs-filter-date"),
  logsFilterWristband: document.getElementById("logs-filter-wristband"),
  logsFilterGroup: document.getElementById("logs-filter-group"),
  logsFilterType: document.getElementById("logs-filter-type"),
  logsTableBody: document.querySelector("#logs-table tbody"),
  exportCsvBtn: document.getElementById("export-csv-btn"),

  reportForm: document.getElementById("report-form"),
  reportDate: document.getElementById("report-date"),
  reportStats: document.getElementById("report-stats"),
  statTotaal: document.getElementById("stat-totaal"),
  statGeslaagd: document.getElementById("stat-geslaagd"),
  statHerkansing: document.getElementById("stat-herkansing"),
  statNietGeslaagd: document.getElementById("stat-niet-geslaagd"),
  statOefensprongen: document.getElementById("stat-oefensprongen"),
  statGemiddelde: document.getElementById("stat-gemiddelde"),

  groupsTableBody: document.querySelector("#groups-table tbody"),
  groupsMessage: document.getElementById("groups-message"),
  groupPincodeForm: document.getElementById("group-pincode-form"),
  groupPincodeRole: document.getElementById("group-pincode-role"),
  groupPincode: document.getElementById("group-pincode"),
  groupPincodeConfirm: document.getElementById("group-pincode-confirm"),
  groupPincodeMessage: document.getElementById("group-pincode-message"),

  networkAddresses: document.getElementById("network-addresses"),
  networkNote: document.getElementById("network-note"),
  networkRefreshBtn: document.getElementById("network-refresh-btn"),
  networkFingerprint: document.getElementById("network-fingerprint"),
  networkFingerprintValue: document.getElementById("network-fingerprint-value"),
  pincodeWarning: document.getElementById("pincode-warning"),

  pairingCodeBtn: document.getElementById("pairing-code-btn"),
  pairingCodeResult: document.getElementById("pairing-code-result"),
  pairingCodeValue: document.getElementById("pairing-code-value"),
  pairingCodeExpiry: document.getElementById("pairing-code-expiry"),
  devicesMessage: document.getElementById("devices-message"),
  lemonStatus: document.getElementById("lemon-status"),
  lemonUrls: document.getElementById("lemon-urls"),
  lemonAttempts: document.getElementById("lemon-attempts"),
  lemonSettingsForm: document.getElementById("lemon-settings-form"),
  lemonSettingsToggle: document.getElementById("lemon-settings-toggle"),
  lemonSettingsPanel: document.getElementById("lemon-settings"),
  lemonKioskHost: document.getElementById("lemon-kiosk-host"),
  lemonKioskPort: document.getElementById("lemon-kiosk-port"),
  lemonPollEnabled: document.getElementById("lemon-poll-enabled"),
  lemonSettingsMessage: document.getElementById("lemon-settings-message"),
  lemonAttemptsEmpty: document.getElementById("lemon-attempts-empty"),
  lemonTestBtn: document.getElementById("lemon-test-btn"),
  lemonMessage: document.getElementById("lemon-message"),
  updateStatus: document.getElementById("update-status"),
  updateAuto: document.getElementById("update-auto"),
  updateCheckBtn: document.getElementById("update-check-btn"),
  updateStableBtn: document.getElementById("update-stable-btn"),
  updateBetaBtn: document.getElementById("update-beta-btn"),
  updateMessage: document.getElementById("update-message"),
  devicesTableBody: document.querySelector("#devices-table tbody"),

  shutdownBtn: document.getElementById("shutdown-btn"),
  shutdownMessage: document.getElementById("shutdown-message"),
};

let currentEmployee = null;
let lastActivityAt = Date.now();

function todayIso() {
  return new Date().toLocaleDateString("sv-SE"); // JJJJ-MM-DD, lokale datum
}

function formatTimestamp(iso) {
  return new Date(iso).toLocaleString("nl-BE");
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

/** Dag + uur zonder jaar, voor de logs zonder datumfilter. */
function formatDayTime(iso) {
  const date = new Date(iso);
  const day = date.toLocaleDateString("nl-BE", { day: "numeric", month: "numeric" });
  return `${day} ${date.toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" })}`;
}

// ---- Tabellen op de telefoon -------------------------------------------------
// Een tabel met de klasse "stack-on-phone" toont op een smal scherm elke rij
// als een blokje (zie style.css). Elke cel krijgt daarvoor de kolomnaam mee.
function labelCells(table) {
  const headers = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
  for (const row of table.querySelectorAll("tbody tr")) {
    [...row.children].forEach((cell, i) => {
      if (headers[i]) cell.dataset.label = headers[i];
    });
  }
}

for (const table of document.querySelectorAll("table.stack-on-phone")) {
  new MutationObserver(() => labelCells(table)).observe(table.querySelector("tbody"), { childList: true });
}

// ---- Auth / session ------------------------------------------------------

function showLogin(message) {
  currentEmployee = null;
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(EMPLOYEE_LABEL_KEY);
  els.adminView.classList.add("hidden");
  els.loginView.classList.remove("hidden");
  els.pincodeWarning.classList.add("hidden");
  els.pairingCodeResult.classList.add("hidden");
  els.pincodeInput.value = "";
  if (message) {
    els.loginError.textContent = message;
    els.loginError.classList.remove("hidden");
  } else {
    els.loginError.classList.add("hidden");
  }
}

function showAdmin(employee) {
  currentEmployee = employee;
  localStorage.setItem(EMPLOYEE_LABEL_KEY, JSON.stringify(employee));
  els.loginView.classList.add("hidden");
  els.adminView.classList.remove("hidden");
  // De naam is het label van de groep ("Vaste medewerkers"): er zijn geen
  // persoonlijke accounts.
  els.userLabel.textContent = employee.name;

  // Enkel de tabbladen van deze groep; de server weigert de rest sowieso.
  for (const btn of els.tabButtons) {
    btn.classList.toggle("hidden", !btn.dataset.roles.split(" ").includes(employee.role));
  }
  if (els.tabButtons.find((b) => b.dataset.tab === activeTab).classList.contains("hidden")) {
    switchTab("bandje");
  }
  // Studenten mogen spelers enkel bekijken, niet aanpassen.
  els.overrideCard.classList.toggle("hidden", employee.role === "student");
  for (const el of document.querySelectorAll(".hide-for-student")) {
    el.classList.toggle("hidden", employee.role === "student");
  }
  loadPlayers();

  lastActivityAt = Date.now();
}

els.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const result = await api.login(els.pincodeInput.value);
    localStorage.setItem(ADMIN_TOKEN_KEY, result.token);
    showAdmin({ id: result.employee_id, name: result.name, role: result.role });
    els.pincodeWarning.classList.toggle("hidden", !result.short_pincode);
  } catch (err) {
    showLogin(err instanceof ApiError ? err.message : "Aanmelden mislukt.");
  }
});

els.logoutBtn.addEventListener("click", async () => {
  try {
    await api.logout();
  } catch {
    // best-effort
  }
  showLogin();
});

function handleUnauthorized() {
  showLogin("Sessie verlopen. Log opnieuw in.");
}

for (const eventName of ["click", "keydown", "touchstart"]) {
  document.addEventListener(eventName, () => {
    lastActivityAt = Date.now();
  });
}

setInterval(() => {
  if (currentEmployee && Date.now() - lastActivityAt > INACTIVITY_TIMEOUT_MS) {
    api.logout().catch(() => {});
    showLogin("Automatisch uitgelogd wegens inactiviteit.");
  }
}, INACTIVITY_CHECK_INTERVAL_MS);

// ---- Tabs ------------------------------------------------------------

let activeTab = "bandje";

function switchTab(tab) {
  activeTab = tab;
  for (const btn of els.tabButtons) {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  }
  for (const [name, panel] of Object.entries(els.tabPanels)) {
    panel.classList.toggle("hidden", name !== tab);
  }
  if (tab === "bandje") loadPlayers();
}

for (const btn of els.tabButtons) {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
}

// ---- Spelers tab ---------------------------------------------------------
// Bandjes worden niet meer gescand: een speler kies je uit de lijst van
// vandaag. Enkel de UUID, het uur, de telefoon en de status: geen namen.

const PLAYERS_REFRESH_MS = 15000;
let currentWristband = null;

function statusBadge(code, small = true) {
  const info = STATUS_INFO[code];
  const badge = document.createElement("span");
  badge.className = `status-badge${small ? " status-badge-small" : ""} status-${info?.kleur ?? "grijs"}`;
  badge.textContent = small ? statusText(code) : info?.tekst ?? code;
  return badge;
}

async function loadPlayers() {
  if (!currentEmployee) return;
  try {
    const players = await api.playersToday();
    els.playersTableBody.textContent = "";
    for (const player of players) {
      const row = tableRow([formatTime(player.last_activity), shortCode(player.wristband_id), "", player.device_name || player.last_source]);
      row.children[1].classList.add("player-code");
      if (player.test) {
        row.classList.add("test-player");
        row.children[1].title = "Testspeler (Beheer → Systeem): telt niet mee in het dagoverzicht";
      }
      row.children[2].append(statusBadge(player.status));
      row.classList.add("player-row");
      row.tabIndex = 0;
      row.dataset.id = player.wristband_id;
      row.classList.toggle("selected", player.wristband_id === currentWristband);
      els.playersTableBody.append(row);
    }
    els.playersEmpty.classList.toggle("hidden", players.length > 0);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    console.error(err);
  }
}

function selectPlayerRow(row) {
  if (!row) return;
  lookupWristband(row.dataset.id).then(() => {
    // Op een smal scherm staat het detail onder de lijst.
    if (window.matchMedia("(max-width: 1000px)").matches) {
      els.wristbandResult.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

els.playersTableBody.addEventListener("click", (event) => selectPlayerRow(event.target.closest("tr")));
els.playersTableBody.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    selectPlayerRow(event.target.closest("tr"));
  }
});
els.playersRefreshBtn.addEventListener("click", loadPlayers);
setInterval(() => {
  if (activeTab === "bandje" && !document.hidden) loadPlayers();
}, PLAYERS_REFRESH_MS);

async function lookupWristband(wristbandId) {
  if (!wristbandId) return;
  els.overrideMessage.classList.add("hidden");
  try {
    const status = await api.wristbandStatus(wristbandId);
    currentWristband = wristbandId;
    renderWristbandStatus(status);
    await loadWristbandHistory(wristbandId);
    els.wristbandResult.classList.remove("hidden");
    for (const row of els.playersTableBody.children) {
      row.classList.toggle("selected", row.dataset.id === wristbandId);
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    els.overrideMessage.textContent = err instanceof ApiError ? err.message : "Fout bij opzoeken.";
    els.overrideMessage.className = "message error";
    els.overrideMessage.classList.remove("hidden");
  }
}

function renderWristbandStatus(body) {
  els.wristbandResultId.textContent = shortCode(body.wristband_id);
  els.wristbandResultId.title = body.wristband_id;
  const info = STATUS_INFO[body.status];
  els.wristbandStatusBadge.textContent = info.tekst;
  els.wristbandStatusBadge.className = `status-badge status-${info.kleur}`;
  els.overrideStatus.value = body.status; // werkt ook het zichtbare label bij (picker.js)
}

async function loadWristbandHistory(wristbandId) {
  const events = await api.wristbandHistory(wristbandId);
  els.wristbandHistoryBody.innerHTML = "";
  for (const event of events) {
    els.wristbandHistoryBody.append(
      tableRow([formatTime(event.timestamp), eventLabel(event.event_type), sourceLabel(event), describeEvent(event)])
    );
  }
}

els.wristbandLookupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  lookupWristband(els.wristbandInput.value.trim());
});

els.overrideForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentWristband) return;
  const reason = els.overrideReason.value.trim();
  if (!reason) {
    showMessage(els.overrideMessage, "Vul een reden in.", "error");
    els.overrideReason.focus();
    return;
  }
  try {
    const result = await api.setWristbandStatus(currentWristband, els.overrideStatus.value, reason);
    renderWristbandStatus(result);
    await loadWristbandHistory(currentWristband);
    showMessage(els.overrideMessage, "Status aangepast.", "success");
    els.overrideReason.value = "";
    loadPlayers();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.overrideMessage, err instanceof ApiError ? err.message : "Fout bij aanpassen.", "error");
  }
});

// ---- Logs tab -----------------------------------------------------------

function currentLogFilters() {
  return {
    event_date: els.logsFilterDate.value || undefined,
    wristband_id: els.logsFilterWristband.value.trim() || undefined,
    role: els.logsFilterGroup.value || undefined,
    event_type: els.logsFilterType.value || undefined,
    limit: 500,
  };
}

async function searchLogs() {
  try {
    const filters = currentLogFilters();
    const events = await api.logs(filters);
    // Met een datumfilter volstaat het uur; zonder ook de dag.
    const when = filters.event_date ? formatTime : formatDayTime;
    els.logsTableBody.innerHTML = "";
    for (const event of events) {
      const row = tableRow([
        when(event.timestamp),
        eventLabel(event.event_type),
        "",
        sourceLabel(event),
        event.group ?? "",
        describeEvent(event),
      ]);
      if (event.wristband_id) {
        const code = document.createElement("button");
        code.type = "button";
        code.className = "player-code-link";
        code.textContent = shortCode(event.wristband_id);
        if (isTestPlayer(event.wristband_id)) code.classList.add("is-test");
        code.title = "Enkel deze speler tonen";
        code.dataset.id = event.wristband_id;
        row.children[2].append(code);
      }
      els.logsTableBody.append(row);
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    console.error(err);
  }
}

els.logsFilterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  searchLogs();
});

// Klik op de code van een speler: enkel die speler tonen.
els.logsTableBody.addEventListener("click", (event) => {
  const code = event.target.closest(".player-code-link");
  if (!code) return;
  els.logsFilterWristband.value = code.dataset.id;
  searchLogs();
});

document.querySelector('.tab-btn[data-tab="logs"]').addEventListener("click", searchLogs);

els.exportCsvBtn.addEventListener("click", async () => {
  try {
    const blob = await api.exportLogsCsv(currentLogFilters());
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "logs.csv";
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    console.error(err);
  }
});

// ---- Dagoverzicht tab -----------------------------------------------------

async function showReport(dateStr) {
  try {
    const report = await api.report(dateStr);
    els.statTotaal.textContent = report.totaal_testsprongen;
    els.statGeslaagd.textContent = report.geslaagd;
    els.statHerkansing.textContent = report.herkansing;
    els.statNietGeslaagd.textContent = report.niet_geslaagd;
    els.statOefensprongen.textContent = report.oefensprongen;
    els.statGemiddelde.textContent =
      report.gemiddelde_tijd_tussen_sprongen_seconden != null
        ? `${Math.round(report.gemiddelde_tijd_tussen_sprongen_seconden)}s`
        : "–";
    els.reportStats.classList.remove("hidden");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    console.error(err);
  }
}

els.reportForm.addEventListener("submit", (event) => {
  event.preventDefault();
  showReport(els.reportDate.value || todayIso());
});

// ---- Pincodes tab ---------------------------------------------------------

const GROUP_PERMISSIONS = {
  admin: "Alles: ook pincodes, telefoons koppelen en afsluiten",
  supervisor:
    "Spelers bekijken en hun status aanpassen (ook met het potloodje op het hostscherm), logs, dagoverzicht",
  student: "Spelers van vandaag bekijken (niet aanpassen)",
};

function showMessage(el, text, kind) {
  el.textContent = text;
  el.className = `message ${kind}`;
  el.classList.toggle("hidden", !text);
}

async function loadGroups() {
  try {
    const groups = await api.groups();
    els.groupsTableBody.textContent = "";
    for (const group of groups) {
      const row = tableRow([group.label, GROUP_PERMISSIONS[group.role] ?? "", group.active ? "Ingesteld" : "Uit"]);
      const actions = document.createElement("td");
      // De beheerder uitzetten kan niet: dan raakt niemand er nog in.
      if (group.active && group.role !== "admin") {
        const disableBtn = document.createElement("button");
        disableBtn.type = "button";
        disableBtn.className = "btn-secondary";
        disableBtn.dataset.role = group.role;
        disableBtn.dataset.label = group.label;
        disableBtn.textContent = "Uitzetten";
        actions.append(disableBtn);
      }
      row.append(actions);
      els.groupsTableBody.append(row);
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.groupsMessage, err instanceof ApiError ? err.message : "Kon de groepen niet ophalen.", "error");
  }
}

els.groupsTableBody.addEventListener("click", async (event) => {
  const btn = event.target.closest("button[data-role]");
  if (!btn) return;
  const confirmed = confirm(
    `Toegang voor "${btn.dataset.label}" uitzetten? Niemand van die groep kan dan nog inloggen, ` +
      "tot je een nieuwe pincode instelt."
  );
  if (!confirmed) return;
  try {
    await api.disableGroup(btn.dataset.role);
    showMessage(els.groupsMessage, `"${btn.dataset.label}" kan niet meer inloggen.`, "success");
    await loadGroups();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.groupsMessage, err instanceof ApiError ? err.message : "Uitzetten mislukt.", "error");
  }
});

els.groupPincodeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const pincode = els.groupPincode.value.trim();
  if (pincode !== els.groupPincodeConfirm.value.trim()) {
    showMessage(els.groupPincodeMessage, "De pincodes komen niet overeen.", "error");
    return;
  }
  const label = els.groupPincodeRole.options[els.groupPincodeRole.selectedIndex].textContent;
  try {
    await api.setGroupPincode(els.groupPincodeRole.value, pincode);
    showMessage(els.groupPincodeMessage, `Nieuwe pincode voor "${label}" ingesteld.`, "success");
    els.groupPincode.value = "";
    els.groupPincodeConfirm.value = "";
    await loadGroups();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.groupPincodeMessage, err instanceof ApiError ? err.message : "Opslaan mislukt.", "error");
  }
});

document.querySelector('.tab-btn[data-tab="pincodes"]').addEventListener("click", loadGroups);

// ---- Systeem tab ----------------------------------------------------------

function showNetworkNote(text) {
  els.networkNote.textContent = text;
  els.networkNote.classList.toggle("hidden", !text);
}

async function loadNetworkInfo() {
  els.networkAddresses.textContent = "";
  showNetworkNote("");
  try {
    const info = await api.networkInfo();
    els.networkFingerprintValue.textContent = info.certificate_fingerprint ?? "";
    els.networkFingerprint.classList.toggle("hidden", !info.certificate_fingerprint);
    if (info.addresses.length === 0) {
      showNetworkNote(
        "Geen netwerkverbinding gevonden op deze pc. Controleer of de " +
          "netwerkkabel/wifi verbonden is en klik op Vernieuwen."
      );
      return info;
    }
    info.addresses.forEach((address, index) => {
      const row = document.createElement("div");
      const value = document.createElement("span");
      value.className = "network-address";
      value.textContent = `${address}:${info.port}`;
      row.append(value);
      if (index === 0 && info.addresses.length > 1) {
        const hint = document.createElement("div");
        hint.className = "network-address-hint";
        hint.textContent = "Meest waarschijnlijk — probeer dit eerst.";
        row.append(hint);
      }
      els.networkAddresses.append(row);
    });
    if (info.addresses.length > 1) {
      showNetworkNote(
        "Deze pc heeft meerdere netwerkverbindingen. Werkt het eerste adres " +
          "niet in de app, probeer dan het volgende."
      );
    }
    return info;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showNetworkNote(err instanceof ApiError ? err.message : "Kon het IP-adres niet ophalen.");
  }
}

function showDevicesMessage(text, kind = "error") {
  els.devicesMessage.textContent = text;
  els.devicesMessage.className = `message ${kind}`;
  els.devicesMessage.classList.toggle("hidden", !text);
}

async function loadDevices() {
  try {
    const devices = await api.pairedDevices();
    els.devicesTableBody.textContent = "";
    if (devices.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 4;
      cell.textContent = "Nog geen toestellen gekoppeld.";
      row.append(cell);
      els.devicesTableBody.append(row);
    }
    for (const device of devices) {
      const row = document.createElement("tr");
      // textContent, nooit innerHTML: de naam komt van de telefoon zelf.
      for (const text of [
        device.name || device.device_id,
        formatTimestamp(device.paired_at),
        formatTimestamp(device.last_seen_at),
      ]) {
        const cell = document.createElement("td");
        cell.textContent = text;
        row.append(cell);
      }
      const actions = document.createElement("td");
      const unpairBtn = document.createElement("button");
      unpairBtn.type = "button";
      unpairBtn.className = "btn-secondary";
      unpairBtn.dataset.id = device.device_id;
      unpairBtn.dataset.name = device.name || device.device_id;
      unpairBtn.textContent = "Ontkoppelen";
      actions.append(unpairBtn);
      row.append(actions);
      els.devicesTableBody.append(row);
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showDevicesMessage(err instanceof ApiError ? err.message : "Kon de toestellen niet ophalen.");
  }
}

els.pairingCodeBtn.addEventListener("click", async () => {
  showDevicesMessage("");
  try {
    const result = await api.createPairingCode();
    els.pairingCodeValue.textContent = result.code;
    const until = new Date(result.expires_at).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
    els.pairingCodeExpiry.textContent = `Geldig tot ${until}, voor één toestel.`;
    els.pairingCodeResult.classList.remove("hidden");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showDevicesMessage(err instanceof ApiError ? err.message : "Kon geen koppelcode aanmaken.");
  }
});

els.devicesTableBody.addEventListener("click", async (event) => {
  const btn = event.target.closest("button[data-id]");
  if (!btn) return;
  const confirmed = confirm(
    `Toestel "${btn.dataset.name}" ontkoppelen? Het kan dan meteen niet meer ` +
      "scannen tot het opnieuw gekoppeld wordt met een nieuwe code."
  );
  if (!confirmed) return;
  try {
    await api.unpairDevice(btn.dataset.id);
    showDevicesMessage(`"${btn.dataset.name}" is ontkoppeld.`, "success");
    await loadDevices();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showDevicesMessage(err instanceof ApiError ? err.message : "Ontkoppelen mislukt.");
  }
});

const LEMON_VIA_LABELS = { post: "doorgestuurd door de kiosk (POST)", get: "opgehaald bij de kiosk (GET)", test: "testspeler" };
const LEMON_ATTEMPT_VIA = { post: "Doorgestuurd (POST)", get: "Opgehaald (GET)" };

/** Ook geweigerde pogingen, met de reden: zo zie je waar het misloopt. */
function renderLemonAttempts(attempts) {
  els.lemonAttempts.textContent = "";
  els.lemonAttemptsEmpty.classList.toggle("hidden", attempts.length > 0);
  for (const attempt of attempts) {
    const row = tableRow([
      formatTime(attempt.at),
      LEMON_ATTEMPT_VIA[attempt.via] ?? attempt.via,
      attempt.sender ?? "",
      attempt.result,
    ]);
    if (!attempt.ok) row.lastElementChild.classList.add("lemon-attempt-error");
    els.lemonAttempts.append(row);
  }
}

function statusRow(label, value) {
  const row = document.createElement("tr");
  const th = document.createElement("th");
  th.textContent = label;
  const td = document.createElement("td");
  td.textContent = value;
  row.append(th, td);
  return row;
}

async function loadLemonStatus(info) {
  try {
    const status = await api.lemonStatus();
    els.lemonStatus.textContent = "";
    els.lemonStatus.append(
      statusRow(
        "Kiosk",
        status.kiosk_host ? `${status.kiosk_host}:${status.kiosk_port}` : "Niet ingesteld (zie Instellingen wijzigen)"
      ),
      statusRow(
        "Ophalen (GET)",
        status.poll_enabled ? (status.poll_error ? `Aan — ${status.poll_error}` : "Aan") : "Uit (enkel doorsturen)"
      ),
      statusRow("Stopbericht (oordeel of geen sprong)", status.scores_error ?? "In orde"),
      statusRow(
        "Laatste spelers",
        status.last_session
          ? `${formatTimestamp(status.last_session.received_at)}, ${status.last_session.players} ` +
              `speler(s), ${LEMON_VIA_LABELS[status.last_session.via] ?? status.last_session.via}`
          : "Nog geen"
      )
    );
    renderLemonAttempts(status.attempts ?? []);
    // Nog geen kiosk ingesteld: meteen de instellingen tonen.
    if (!status.kiosk_host) toggleLemonSettings(true);
    // Het formulier niet overschrijven terwijl de beheerder aan het typen is.
    if (!els.lemonSettingsForm.contains(document.activeElement)) {
      els.lemonKioskHost.value = status.kiosk_host ?? "";
      els.lemonKioskPort.value = status.kiosk_port;
      els.lemonPollEnabled.checked = status.poll_enabled;
    }
    els.lemonUrls.textContent = "";
    const hint = document.createElement("div");
    hint.className = "network-address-hint";
    hint.textContent = "Adres om door te geven aan Lemon (doorsturen via POST):";
    els.lemonUrls.append(hint);
    for (const address of info?.addresses ?? []) {
      const value = document.createElement("span");
      value.className = "network-address lemon-url";
      value.textContent = `https://${address}:${info.port}${status.post_path}`;
      els.lemonUrls.append(value);
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.lemonMessage, err instanceof ApiError ? err.message : "Kon de koppeling niet nakijken.", "error");
  }
}

function toggleLemonSettings(open) {
  els.lemonSettingsPanel.classList.toggle("hidden", !open);
  els.lemonSettingsToggle.setAttribute("aria-expanded", String(open));
  els.lemonSettingsToggle.textContent = open ? "Instellingen verbergen" : "Instellingen wijzigen";
}

els.lemonSettingsToggle.addEventListener("click", () =>
  toggleLemonSettings(els.lemonSettingsPanel.classList.contains("hidden"))
);

els.lemonSettingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const host = els.lemonKioskHost.value.trim();
  const port = Number(els.lemonKioskPort.value) || 4100;
  try {
    await api.saveKioskSettings(host, port, els.lemonPollEnabled.checked);
    showMessage(
      els.lemonSettingsMessage,
      host ? `Opgeslagen: de koppeling gebruikt nu ${host}:${port}.` : "Opgeslagen: de koppeling met de kiosk staat uit.",
      "success"
    );
    els.lemonKioskHost.blur();
    loadLemonStatus(await api.networkInfo());
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.lemonSettingsMessage, err instanceof ApiError ? err.message : "Opslaan mislukt.", "error");
  }
});

els.lemonTestBtn.addEventListener("click", async () => {
  try {
    await api.sendTestPlayer();
    showMessage(els.lemonMessage, "Testspeler verstuurd: hij verschijnt nu op elk gekoppeld hostscherm.", "success");
    loadLemonStatus(await api.networkInfo());
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.lemonMessage, err instanceof ApiError ? err.message : "Versturen mislukt.", "error");
  }
});

// ---- Updates (Systeem) ------------------------------------------------

function releaseText(release) {
  if (!release) return "Geen";
  const date = release.published_at ? ` (${formatTimestamp(release.published_at)})` : "";
  return `${release.version}${date}${release.newer ? " — nieuwer" : ""}`;
}

const offeredUpdates = { stable: null, beta: null };

function renderUpdates(info) {
  const check = info.check;
  els.updateStatus.textContent = "";
  els.updateStatus.append(
    statusRow("Huidige versie", info.current_version),
    statusRow("Laatste versie", check ? (check.error ?? releaseText(check.stable)) : "Nog niet gecontroleerd"),
    statusRow("Beta", check && !check.error ? releaseText(check.beta) : "—"),
    statusRow(
      "Laatste update",
      info.last_result ? `${formatTimestamp(info.last_result.at)}: ${info.last_result.message}` : "Nog geen"
    )
  );
  els.updateAuto.checked = info.auto_install;

  const blocked = info.dev_checkout
    ? "Dit is een ontwikkelkopie (git): werk die bij met git pull."
    : !info.can_restart
      ? "De server is niet via de app gestart: installeren kan niet vanaf dit scherm."
      : null;
  const stable = check?.stable?.newer ? check.stable : null;
  const beta = check?.beta?.newer ? check.beta : null;
  offeredUpdates.stable = stable?.version ?? null;
  offeredUpdates.beta = beta?.version ?? null;
  els.updateStableBtn.textContent = stable ? `Bijwerken naar ${stable.version}` : "";
  els.updateBetaBtn.textContent = beta ? `Beta ${beta.version} installeren` : "";
  els.updateStableBtn.classList.toggle("hidden", !stable || !!blocked);
  els.updateBetaBtn.classList.toggle("hidden", !beta || !!blocked);
  if (blocked && (stable || beta)) showMessage(els.updateMessage, blocked, "error");
}

async function runUpdateAction(action, errorText) {
  try {
    renderUpdates(await action());
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.updateMessage, err instanceof ApiError ? err.message : errorText, "error");
  }
}

function loadUpdates() {
  return runUpdateAction(() => api.updateStatus(), "Kon de updates niet laden.");
}

els.updateCheckBtn.addEventListener("click", async () => {
  els.updateCheckBtn.disabled = true;
  showMessage(els.updateMessage, "", "success");
  await runUpdateAction(() => api.checkForUpdates(), "Controleren mislukt.");
  els.updateCheckBtn.disabled = false;
});

els.updateAuto.addEventListener("change", () =>
  runUpdateAction(() => api.setAutoUpdate(els.updateAuto.checked), "Opslaan mislukt.")
);

async function installUpdate(channel, version) {
  const beta = channel === "beta" ? "beta-" : "";
  const confirmed = confirm(
    `Versie ${version} (${beta}update) installeren?

Het systeem herstart: ongeveer een minuut ` +
      "werken het host- en beheerscherm niet, ook niet op de telefoons. Mislukt de update, " +
      "dan wordt de huidige versie teruggezet."
  );
  if (!confirmed) return;
  for (const btn of [els.updateCheckBtn, els.updateStableBtn, els.updateBetaBtn]) btn.disabled = true;
  showMessage(els.updateMessage, `Versie ${version} downloaden…`, "success");
  try {
    await api.installUpdate(channel);
    showMessage(
      els.updateMessage,
      `Versie ${version} wordt geïnstalleerd. Het systeem herstart: dit venster sluit en opent vanzelf opnieuw met de nieuwe versie.`,
      "success"
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    showMessage(els.updateMessage, err instanceof ApiError ? err.message : "Installeren mislukt.", "error");
    for (const btn of [els.updateCheckBtn, els.updateStableBtn, els.updateBetaBtn]) btn.disabled = false;
  }
}

els.updateStableBtn.addEventListener("click", () => installUpdate("stable", offeredUpdates.stable));
els.updateBetaBtn.addEventListener("click", () => installUpdate("beta", offeredUpdates.beta));

async function loadSystemTab() {
  loadDevices();
  const info = await loadNetworkInfo();
  loadLemonStatus(info);
  loadUpdates();
}

document.querySelector('.tab-btn[data-tab="systeem"]').addEventListener("click", loadSystemTab);
els.networkRefreshBtn.addEventListener("click", loadSystemTab);

els.shutdownBtn.addEventListener("click", async () => {
  const confirmed = confirm(
    "Weet je zeker dat je de applicatie wil afsluiten? Het host- en " +
      "beheerscherm werken dan niet meer, ook niet op de telefoon. " +
      "Enkel via de pc zelf terug op te starten — dit kan niet vanaf de telefoon."
  );
  if (!confirmed) return;

  els.shutdownBtn.disabled = true;
  try {
    await api.shutdown();
    els.shutdownMessage.textContent = "Server wordt afgesloten… Je kan dit venster nu sluiten.";
    els.shutdownMessage.className = "message success";
    els.shutdownMessage.classList.remove("hidden");
    // Best effort: browsers alleen laten scripts een tabblad sluiten dat
    // zelf via script geopend is (start-app.bat opent via de OS, niet via
    // script) — dit werkt dus niet overal, vandaar ook de boodschap hierboven.
    setTimeout(() => window.close(), 400);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return handleUnauthorized();
    els.shutdownMessage.textContent = err instanceof ApiError ? err.message : "Fout bij afsluiten.";
    els.shutdownMessage.className = "message error";
    els.shutdownMessage.classList.remove("hidden");
    els.shutdownBtn.disabled = false;
  }
});

// ---- Bootstrap --------------------------------------------------------

for (const select of document.querySelectorAll("#admin-view select")) {
  enhanceSelect(select);
}

els.reportDate.value = todayIso();
els.logsFilterDate.value = todayIso();

startHealthPolling(POLLING_INTERVAL_MS, (online) => {
  els.banner.classList.toggle("hidden", online);
});

(async function bootstrap() {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY);
  if (!token) {
    showLogin();
    return;
  }
  try {
    const me = await api.me();
    showAdmin(me);
  } catch {
    showLogin();
  }
})();
