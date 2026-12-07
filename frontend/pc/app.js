import { api, startHealthPolling } from "../shared/api.js";

// Startscherm van de pc. Vraagt om de paar seconden na of de server nog
// antwoordt: zo staat hier nooit "draait" als hij gestopt is. Na een update
// herlaadt de pagina zichzelf (startHealthPolling).
const POLLING_INTERVAL_MS = 3000;
const CHECKS_INTERVAL_MS = 5000;
// Geen teken van een telefoon in zoveel tijd: misschien staat de app niet open.
const PHONE_QUIET_MS = 5 * 60 * 1000;

const els = {
  status: document.getElementById("pc-status"),
  title: document.getElementById("pc-title"),
  lead: document.getElementById("pc-lead"),
  meta: document.getElementById("pc-meta"),
  checks: document.getElementById("pc-checks"),
  kiosk: document.getElementById("pc-kiosk"),
  phones: document.getElementById("pc-phones"),
};

function clock(iso) {
  return new Date(iso).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
}

/** state: "ok" (groen), "warn" (oranje), "bad" (rood) of "off" (grijs). */
function setCheck(item, state, text) {
  item.dataset.state = state;
  item.querySelector(".pc-check-value").textContent = text;
}

async function showChecks() {
  let status;
  try {
    status = await api.pcStatus();
  } catch {
    return; // geen verbinding: de grote status hierboven toont het al
  }
  const { kiosk, phones } = status;
  if (!kiosk.configured) {
    setCheck(els.kiosk, "off", "Niet ingesteld (Beheer → Systeem)");
  } else if (kiosk.error) {
    setCheck(els.kiosk, "bad", kiosk.error);
  } else if (kiosk.last_contact) {
    setCheck(els.kiosk, "ok", `Laatste contact om ${clock(kiosk.last_contact)}`);
  } else {
    setCheck(els.kiosk, "warn", "Nog geen contact sinds het opstarten");
  }

  if (!phones.paired) {
    setCheck(els.phones, "off", "Nog geen telefoon gekoppeld (Beheer → Systeem)");
  } else {
    const quiet = !phones.last_active || Date.now() - new Date(phones.last_active) > PHONE_QUIET_MS;
    const count = phones.paired === 1 ? "1 gekoppeld" : `${phones.paired} gekoppeld`;
    const seen = phones.last_active ? ` · laatst actief om ${clock(phones.last_active)}` : "";
    setCheck(els.phones, quiet ? "warn" : "ok", count + seen);
  }
}

function time() {
  return new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

async function showVersion() {
  try {
    const health = await api.health();
    els.meta.textContent = `Versie ${health.app_version}`;
  } catch {
    // De status hierboven toont het al.
  }
}

startHealthPolling(POLLING_INTERVAL_MS, (online) => {
  els.status.classList.toggle("is-ok", online);
  els.status.classList.toggle("is-down", !online);
  els.checks.classList.toggle("hidden", !online);
  if (online) {
    showVersion();
    showChecks();
    els.title.textContent = "Het systeem draait";
    els.lead.innerHTML = "<strong>Je hoeft hier niets in te geven.</strong>";
  } else {
    els.title.textContent = "Het systeem reageert niet";
    els.lead.innerHTML =
      "Laat niemand springen. Start het systeem opnieuw:" +
      "<strong>dubbelklik op Toelatingssysteem op het bureaublad.</strong>";
    els.meta.textContent = `Geen antwoord sinds ${time()}`;
  }
});

setInterval(showChecks, CHECKS_INTERVAL_MS);
