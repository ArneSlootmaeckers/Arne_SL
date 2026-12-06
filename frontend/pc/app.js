import { api, startHealthPolling } from "../shared/api.js";

// Startscherm van de pc. Vraagt om de paar seconden na of de server nog
// antwoordt: zo staat hier nooit "draait" als hij gestopt is. Na een update
// herlaadt de pagina zichzelf (startHealthPolling).
const POLLING_INTERVAL_MS = 3000;

const els = {
  status: document.getElementById("pc-status"),
  title: document.getElementById("pc-title"),
  lead: document.getElementById("pc-lead"),
  notes: document.getElementById("pc-notes"),
  meta: document.getElementById("pc-meta"),
};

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
  els.notes.classList.toggle("hidden", !online);
  if (online) {
    showVersion();
    els.title.textContent = "Het systeem draait";
    els.lead.innerHTML =
      "De telefoons en de kiosk kunnen gebruikt worden.<strong>Je hoeft hier niets in te geven.</strong>";
  } else {
    els.title.textContent = "Het systeem reageert niet";
    els.lead.innerHTML =
      "Laat niemand springen. Start het systeem opnieuw:" +
      "<strong>dubbelklik op Toelatingssysteem op het bureaublad.</strong>";
    els.meta.textContent = `Geen antwoord sinds ${time()}`;
  }
});
