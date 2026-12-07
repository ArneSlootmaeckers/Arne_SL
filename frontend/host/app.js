import {
  ApiError,
  api,
  clearDeviceToken,
  getDeviceName,
  getDeviceToken,
  setDeviceName,
  setDeviceToken,
  startHealthPolling,
} from "../shared/api.js";
import { playFailureSound, playNeutralSound, playSuccessSound } from "../shared/sound.js";

const POLLING_INTERVAL_MS = 3000;
const CONFIRMATION_DISPLAY_MS = 3000;
const FINAL_RESULT_DISPLAY_MS = 5000;
const REJECTED_TOAST_MS = 2500;
const LEMON_POLL_INTERVAL_MS = 1500;
// Een sessie die al ouder is wanneer dit scherm (opnieuw) laadt, wordt niet
// meer automatisch geopend: die speler is waarschijnlijk al gesprongen.
const LEMON_FRESH_SECONDS = 20;

// Grote titel + (soms) een kleinere regel eronder, zodat een lange zin niet
// op een rare plek afbreekt.
const STATUS_INFO = {
  NOG_NIET_GESPRONGEN: { kleur: "groen", tekst: "1e poging" },
  HERKANSING: { kleur: "oranje", tekst: "2e poging", sub: "Laatste kans" },
  GESLAAGD: { kleur: "groen", tekst: "Geslaagd", sub: "Mag naar de Ski Jump" },
  NIET_GESLAAGD: { kleur: "rood", tekst: "Vandaag niet meer toegestaan" },
};

const FINAL_STATUSES = new Set(["GESLAAGD", "NIET_GESLAAGD"]);

const els = {
  banner: document.getElementById("connection-banner"),
  toast: document.getElementById("rejected-toast"),
  pairView: document.getElementById("pair-view"),
  pairForm: document.getElementById("pair-form"),
  pairCode: document.getElementById("pair-code"),
  pairName: document.getElementById("pair-name"),
  pairSubmit: document.getElementById("pair-submit"),
  pairError: document.getElementById("pair-error"),
  waitingView: document.getElementById("waiting-view"),
  waitingTitle: document.getElementById("waiting-title"),
  waitingHint: document.getElementById("waiting-hint"),
  playerChooser: document.getElementById("player-chooser"),
  playerChooserList: document.getElementById("player-chooser-list"),
  playerCard: document.getElementById("player-card"),
  playerAvatar: document.getElementById("player-avatar"),
  playerName: document.getElementById("player-name"),
  resultView: document.getElementById("result-view"),
  wristbandId: document.getElementById("wristband-id"),
  statusBanner: document.getElementById("status-banner"),
  statusText: document.getElementById("status-text"),
  statusSub: document.getElementById("status-sub"),
  verdictActions: document.getElementById("verdict-actions"),
  practiceActions: document.getElementById("practice-actions"),
  blockedHint: document.getElementById("blocked-hint"),
  btnGesprongen: document.getElementById("btn-gesprongen"),
  finalResultBarTrack: document.getElementById("final-result-bar-track"),
  finalResultBar: document.getElementById("final-result-bar"),
  cancelActions: document.getElementById("cancel-actions"),
  btnGroen: document.getElementById("btn-groen"),
  btnRood: document.getElementById("btn-rood"),
  btnCancel: document.getElementById("btn-cancel"),
  editBtn: document.getElementById("edit-btn"),
  editDialog: document.getElementById("edit-dialog"),
  editForm: document.getElementById("edit-form"),
  editWho: document.getElementById("edit-who"),
  editOptions: [...document.querySelectorAll("#edit-options .edit-option")],
  editReason: document.getElementById("edit-reason"),
  editPin: document.getElementById("edit-pin"),
  editError: document.getElementById("edit-error"),
  editCancel: document.getElementById("edit-cancel"),
  editSave: document.getElementById("edit-save"),
};

let countdownInterval = null;
let returnTimeout = null;
// Bij NIET_GESLAAGD staat er geen openstaande scan meer om te annuleren
// (die is al opgelost) — de knop keert dan gewoon meteen terug naar
// "wacht op scan" zonder de server aan te spreken.
let hasPendingScanToCancel = false;
// Telt elke getoonde scan. Een nieuw bandje mag altijd gescand worden, ook
// terwijl een vorig nog op een oordeel of bevestiging wacht: een antwoord
// van de server dat nog bij die vorige scan hoort, mag het scherm van de
// nieuwe scan dan niet meer wegnemen.
let scanSeq = 0;
// De speler die nu getoond wordt (voor het potloodje), en hoe de lopende
// timer opnieuw te starten is als het aanpassen geannuleerd wordt.
let shown = null;
let resumeTimer = null;
let editOpen = false;
let editChoice = null;

function clearTimers() {
  if (countdownInterval) clearInterval(countdownInterval);
  if (returnTimeout) clearTimeout(returnTimeout);
  countdownInterval = null;
  returnTimeout = null;
}

function showWaiting() {
  clearTimers();
  shown = null;
  resumeTimer = null;
  els.pairView.classList.add("hidden");
  els.resultView.classList.add("hidden");
  els.waitingView.classList.remove("hidden");
  // Nog spelers van dezelfde sessie over? Dan meteen weer laten kiezen.
  renderChooser();
}

function isPaired() {
  return els.pairView.classList.contains("hidden");
}

/** Zonder geldige toestelsleutel weigert de server elke scan en elk oordeel:
 * dan eerst (opnieuw) koppelen met een code van een beheerder. */
function showPairing() {
  clearTimers();
  closeEdit();
  shown = null;
  resumeTimer = null;
  scanSeq += 1; // een antwoord op een eerdere scan mag dit niet meer wegnemen
  clearDeviceToken();
  els.waitingView.classList.add("hidden");
  els.resultView.classList.add("hidden");
  els.pairView.classList.remove("hidden");
  els.pairCode.value = "";
  els.pairName.value = getDeviceName() ?? "";
  els.pairError.classList.add("hidden");
}

/** True als de fout betekent dat dit toestel niet (meer) gekoppeld is. */
function handleUnpaired(err) {
  if (err instanceof ApiError && err.status === 401) {
    showPairing();
    return true;
  }
  return false;
}

async function handlePair(event) {
  event.preventDefault();
  const code = els.pairCode.value.trim();
  const name = els.pairName.value.trim();
  els.pairError.classList.add("hidden");
  els.pairSubmit.disabled = true;
  try {
    const result = await api.pair(code, name);
    setDeviceToken(result.token);
    if (name) setDeviceName(name);
    playSuccessSound();
    showWaiting();
  } catch (err) {
    els.pairError.textContent = err instanceof ApiError ? err.message : "Geen verbinding met de server.";
    els.pairError.classList.remove("hidden");
    els.pairCode.select();
  } finally {
    els.pairSubmit.disabled = false;
  }
}

function showRejectedToast(message) {
  playFailureSound();
  els.toast.textContent = message;
  els.toast.classList.remove("hidden");
  setTimeout(() => els.toast.classList.add("hidden"), REJECTED_TOAST_MS);
}

function applyStatusBanner(status) {
  const info = STATUS_INFO[status];
  els.statusBanner.className = `status-banner status-${info.kleur}`;
  els.statusText.textContent = info.tekst;
  els.statusSub.textContent = info.sub ?? "";
  els.statusSub.classList.toggle("hidden", !info.sub);
}

/** "Gesprongen" bij een speler die al geslaagd is: hij deed de Ski Jump of
 * een cliff jump. Ook de game aan de kiosk wordt gestopt (server). */
async function handleGesprongen() {
  clearTimers();
  const seq = scanSeq;
  try {
    await api.practiceAck();
    playSuccessSound();
  } catch (err) {
    if (seq !== scanSeq || handleUnpaired(err)) return;
    showRejectedToast(err instanceof ApiError ? err.message : "Er ging iets mis.");
  } finally {
    if (seq === scanSeq) showWaiting();
  }
}

/** Zichtbare, leeglopende balk voor de eindresultaten GESLAAGD/NIET_GESLAAGD:
 * na `durationMs` roept dit `onExpire` op (auto-bevestiging of gewoon terug
 * naar "wacht op scan"). */
function startFinalResultCountdown(durationMs, onExpire) {
  clearTimers();
  resumeTimer = () => startFinalResultCountdown(durationMs, onExpire);
  els.finalResultBarTrack.classList.remove("hidden");
  const expiresAt = Date.now() + durationMs;

  function tick() {
    const remainingMs = expiresAt - Date.now();
    if (remainingMs <= 0) {
      clearInterval(countdownInterval);
      countdownInterval = null;
      els.finalResultBar.style.width = "0%";
      onExpire();
      return;
    }
    els.finalResultBar.style.width = `${Math.max(0, (remainingMs / durationMs) * 100)}%`;
  }
  els.finalResultBar.style.width = "100%";
  countdownInterval = setInterval(tick, 100);
}

// ---- Spelers van de Lemon-kiosk --------------------------------------------
// Naam en foto staan enkel in het geheugen van deze pagina, zolang de speler
// getoond wordt: nooit in localStorage, nooit in de console, en nooit terug
// naar de server (die krijgt enkel de UUID van de speler).

let lemonSessionKey = null;
let lemonFirstPoll = true;
let lemonPlayersLeft = [];

function playerLabel(player) {
  return player.last_initial ? `${player.first_name} ${player.last_initial}.` : player.first_name;
}

function fillAvatar(container, player) {
  container.textContent = "";
  container.style.background = player.avatar_color || "";
  const initials = document.createElement("span");
  initials.textContent = ((player.first_name || "?")[0] + (player.last_initial || "")).toUpperCase();
  container.append(initials);
  if (player.avatar_url) {
    // Tijdelijke link van Lemon: rechtstreeks inladen, nergens bewaren.
    const img = document.createElement("img");
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => img.remove());
    img.src = player.avatar_url;
    container.append(img);
  }
}

function renderChooser() {
  const show = lemonPlayersLeft.length > 0;
  els.playerChooser.classList.toggle("hidden", !show);
  els.playerChooserList.textContent = "";
  for (const player of lemonPlayersLeft) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "player-choice";
    const avatar = document.createElement("div");
    avatar.className = "player-avatar";
    fillAvatar(avatar, player);
    const name = document.createElement("span");
    name.textContent = playerLabel(player);
    button.append(avatar, name);
    button.addEventListener("click", () => openPlayer(player));
    els.playerChooserList.append(button);
  }
}

function openPlayer(player) {
  lemonPlayersLeft = lemonPlayersLeft.filter((p) => p.id !== player.id);
  renderChooser();
  handleScan(player.id, player);
}

// Spelers komen enkel nog binnen via de kiosk: bandjes scannen met de
// telefoon (NFC) of met een losse lezer kan niet meer.
function showLemonWaitingText(enabled) {
  els.waitingTitle.textContent = enabled ? "Wacht op de volgende speler" : "Geen kiosk ingesteld";
  els.waitingHint.textContent = enabled
    ? "Spelers komen vanzelf binnen via de kiosk."
    : "Een beheerder stelt de kiosk in op Beheer → Systeem.";
}

async function pollLemon() {
  // Tijdens het aanpassen van een status geen nieuwe speler openen: die
  // komt binnen zodra het venster dicht is.
  if (!isPaired() || editOpen) return;
  let body;
  try {
    body = await api.lemonSession();
  } catch (err) {
    handleUnpaired(err);
    return;
  }
  showLemonWaitingText(body.enabled);
  const session = body.session;
  const firstPoll = lemonFirstPoll;
  lemonFirstPoll = false;
  if (!session) {
    // Sessie verlopen: ook de nog niet gekozen spelers vergeten.
    if (lemonPlayersLeft.length) {
      lemonPlayersLeft = [];
      renderChooser();
    }
    return;
  }
  if (session.key === lemonSessionKey) return;
  lemonSessionKey = session.key;
  if (firstPoll && session.age_seconds > LEMON_FRESH_SECONDS) return;

  // Een nieuwe sessie vervangt de vorige, net als een nieuwe scan.
  lemonPlayersLeft = session.players.slice();
  if (lemonPlayersLeft.length === 1) {
    openPlayer(lemonPlayersLeft[0]);
  } else {
    renderChooser();
  }
}

function renderScanResult(body, player = null) {
  scanSeq += 1;
  clearTimers();
  shown = { wristbandId: body.wristband_id, player, status: body.status };
  resumeTimer = null;
  // Speler van de kiosk: naam en foto i.p.v. de (voor de host betekenisloze) UUID.
  els.wristbandId.textContent = player ? "" : body.wristband_id;
  els.wristbandId.classList.toggle("hidden", Boolean(player));
  els.playerCard.classList.toggle("hidden", !player);
  if (player) {
    els.playerName.textContent = playerLabel(player);
    fillAvatar(els.playerAvatar, player);
  } else {
    els.playerName.textContent = "";
    els.playerAvatar.textContent = "";
  }
  applyStatusBanner(body.status);

  // Elke geopende speler blijft open tot de host hem afsluit (geen timers):
  // de server houdt hem open en "Geen sprong / annuleer" stopt zijn game.
  const blocked = !body.requires_verdict && !body.requires_practice_ack;
  hasPendingScanToCancel = true;
  els.verdictActions.classList.toggle("hidden", !body.requires_verdict);
  els.practiceActions.classList.toggle("hidden", !body.requires_practice_ack);
  els.blockedHint.classList.toggle("hidden", !blocked);
  els.cancelActions.classList.remove("hidden");
  els.finalResultBarTrack.classList.add("hidden");

  els.waitingView.classList.add("hidden");
  els.resultView.classList.remove("hidden");

  if (body.requires_verdict) {
    // 1e/2e poging: geen timer — het scherm blijft staan tot er een oordeel
    // is, "Geen sprong / annuleer" gedrukt wordt, of een nieuw bandje scant.
  } else if (body.requires_practice_ack) {
    // Al geslaagd: geen timer. Het scherm weet niet of hij naar de Ski Jump
    // gaat, een cliff jump doet of niet springt: de host kiest "Gesprongen"
    // of "Geen sprong / annuleer" (beide stoppen de game aan de kiosk).
  } else {
    // Vandaag niet meer toegestaan: geen timer. Hij mag niet springen, maar
    // zijn game aan de kiosk loopt: "Geen sprong / annuleer" stopt die.
  }
}

async function handleScan(wristbandId, player = null) {
  if (!isPaired()) return;
  try {
    const body = await api.scan(wristbandId);
    renderScanResult(body, player);
  } catch (err) {
    if (handleUnpaired(err)) return;
    if (!(err instanceof ApiError)) console.error(err);
    showRejectedToast(err instanceof ApiError ? err.message : "Er ging iets mis. Probeer opnieuw.");
  }
}

async function handleVerdict(verdict) {
  clearTimers();
  const seq = scanSeq;
  try {
    const result = await api.verdict(verdict);
    if (seq !== scanSeq) return;
    playSuccessSound();
    if (shown) shown.status = result.status;
    els.blockedHint.classList.add("hidden");
    applyStatusBanner(result.status);
    els.verdictActions.classList.add("hidden");
    hasPendingScanToCancel = false;
    if (FINAL_STATUSES.has(result.status)) {
      // Geen openstaande scan meer (die is net opgelost): annuleren betekent
      // hier gewoon meteen terug naar "wacht op scan".
      els.cancelActions.classList.toggle("hidden", result.status !== "NIET_GESLAAGD");
      startFinalResultCountdown(FINAL_RESULT_DISPLAY_MS, showWaiting);
    } else {
      // HERKANSING: geen eindresultaat, gewoon kort bevestigen en verder.
      els.cancelActions.classList.add("hidden");
      els.finalResultBarTrack.classList.add("hidden");
      resumeTimer = () => {
        returnTimeout = setTimeout(showWaiting, CONFIRMATION_DISPLAY_MS);
      };
      resumeTimer();
    }
  } catch (err) {
    if (seq !== scanSeq || handleUnpaired(err)) return;
    showRejectedToast(err instanceof ApiError ? err.message : "Er ging iets mis.");
    showWaiting();
  }
}

async function handleCancel() {
  // The visitor scanned but didn't actually jump (changed their mind, called
  // away, ...): discard the pending scan without any status change, instead
  // of waiting out the full time-out.
  clearTimers();
  if (!hasPendingScanToCancel) {
    // NIET_GESLAAGD heeft geen openstaande scan (die is al opgelost) — hier
    // is deze knop gewoon een snelle terugkeer naar "wacht op scan".
    playNeutralSound();
    showWaiting();
    return;
  }
  const seq = scanSeq;
  try {
    await api.cancelScan();
    playNeutralSound();
  } catch (err) {
    if (handleUnpaired(err)) return;
    if (seq === scanSeq) showRejectedToast(err instanceof ApiError ? err.message : "Er ging iets mis.");
  } finally {
    if (seq === scanSeq) showWaiting();
  }
}

// ---- Potloodje: status aanpassen ------------------------------------------
// Bandjes worden niet meer gescand, dus opzoeken op het beheerscherm kan niet
// meer: hier past een vaste medewerker (of de beheerder) de status aan van de
// speler die nu getoond wordt, met de pincode van zijn groep. Die pincode
// geldt enkel voor deze ene wijziging en wordt nergens bewaard.

function openEdit() {
  if (!shown || editOpen) return;
  editOpen = true;
  clearTimers(); // het scherm blijft staan zolang het venster open is
  editChoice = null;
  els.editWho.textContent = shown.player ? playerLabel(shown.player) : shown.wristbandId;
  for (const option of els.editOptions) {
    option.classList.toggle("is-current", option.dataset.status === shown.status);
    option.classList.remove("is-selected");
  }
  els.editReason.value = "";
  els.editPin.value = "";
  els.editError.classList.add("hidden");
  els.editDialog.classList.remove("hidden");
}

function closeEdit() {
  editOpen = false;
  els.editPin.value = "";
  els.editDialog.classList.add("hidden");
}

function showEditError(message) {
  els.editError.textContent = message;
  els.editError.classList.remove("hidden");
}

function chooseEditStatus(option) {
  editChoice = option.dataset.status;
  for (const other of els.editOptions) other.classList.toggle("is-selected", other === option);
  els.editError.classList.add("hidden");
}

async function saveEdit(event) {
  event.preventDefault();
  if (!shown) return closeEdit();
  if (!editChoice) return showEditError("Kies eerst de nieuwe status.");
  const reason = els.editReason.value.trim();
  if (!reason) return showEditError("Vul een reden in.");
  const pincode = els.editPin.value.trim();
  if (!pincode) return showEditError("Vul de pincode van een vaste medewerker in.");

  const { wristbandId, player } = shown;
  els.editSave.disabled = true;
  try {
    await api.hostSetStatus(wristbandId, editChoice, reason, pincode);
  } catch (err) {
    if (handleUnpaired(err)) return;
    els.editPin.value = "";
    showEditError(err instanceof ApiError ? err.message : "Geen verbinding met de server.");
    return;
  } finally {
    els.editSave.disabled = false;
  }

  const newStatus = editChoice;
  closeEdit();
  playSuccessSound();
  // De speler opnieuw openen met de nieuwe status (bv. een extra kans: dan
  // kan er meteen een oordeel gegeven worden). Kreeg hij al een oordeel of
  // "Geen sprong", dan kan dat niet meer zonder nieuwe scan aan de kiosk:
  // dan enkel de nieuwe status tonen en terug naar wachten.
  try {
    renderScanResult(await api.scan(wristbandId), player);
  } catch (err) {
    if (handleUnpaired(err)) return;
    shown = { wristbandId, player, status: newStatus };
    hasPendingScanToCancel = false;
    applyStatusBanner(newStatus);
    els.verdictActions.classList.add("hidden");
    els.practiceActions.classList.add("hidden");
    els.cancelActions.classList.add("hidden");
    els.blockedHint.classList.add("hidden");
    startFinalResultCountdown(FINAL_RESULT_DISPLAY_MS, showWaiting);
  }
}

els.editBtn.addEventListener("click", openEdit);
for (const option of els.editOptions) option.addEventListener("click", () => chooseEditStatus(option));
els.editForm.addEventListener("submit", saveEdit);
els.editCancel.addEventListener("click", () => {
  closeEdit();
  if (resumeTimer) resumeTimer();
});

els.btnGroen.addEventListener("click", () => handleVerdict("GROEN"));
els.btnRood.addEventListener("click", () => handleVerdict("ROOD"));
els.btnCancel.addEventListener("click", handleCancel);
els.btnGesprongen.addEventListener("click", handleGesprongen);
els.pairForm.addEventListener("submit", handlePair);

const params = new URLSearchParams(location.search);

// Oudere versies van de Android-app geven een naam mee in het adres
// (?toestel=Host%201), ook een lege. De naam wordt nu één keer ingesteld bij
// het koppelen: een lege naam mag die niet wissen.
if (params.get("toestel")) setDeviceName(params.get("toestel"));

if (getDeviceToken()) showWaiting();
else showPairing();

pollLemon();
setInterval(pollLemon, LEMON_POLL_INTERVAL_MS);

startHealthPolling(POLLING_INTERVAL_MS, (online) => {
  els.banner.classList.toggle("hidden", online);
  if (!online || !isPaired()) return;
  // Bij elke (her)verbinding: nagaan of de sleutel nog geldig is (een
  // beheerder kan het toestel ontkoppeld hebben), en de naam opnieuw
  // doorgeven, zodat de server die ook kent als hij onbereikbaar was toen
  // de naam ingesteld werd.
  api.currentDevice().catch(handleUnpaired);
  if (getDeviceName() !== null) api.setDeviceName(getDeviceName()).catch(() => {});
});
