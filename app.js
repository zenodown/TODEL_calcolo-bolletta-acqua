// Tariffe Sistemi Salerno 2026 (Delibera Commissariale EIC n. 53 del 30/10/2026)
const TARIFFS = {
  quotaFissaAnno: 23.894134,
  quotaFissaGiorno: 0.065463, // €/PDP/giorno
  acqScaglione1MaxAnno: 18,   // 0-18 mc/anno
  acqScaglione2DeltaAnno: 54, // 19-72 mc/anno (72 - 18 = 54)
  acqTariffa1: 1.144691,      // Agevolata
  acqTariffa2: 1.975516,      // Base
  acqTariffa3: 2.529398,      // Prima eccedenza
  fognatura: 0.121462,
  depurazione: 0.869455,
  ui1: 0.006000,
  ui2: 0.009000,
  ui3: 0.017900,
  uiServizi: 3,               // Acquedotto, Fognatura, Depurazione
  ivaRate: 0.10,
  prevRounding: 0.20          // Arrotondamento attuale bolletta precedente
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtEur = (n) => n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const fmtRate = (n) => n.toLocaleString("it-IT", { minimumFractionDigits: 6, maximumFractionDigits: 6 });

const el = {
  lastReading: document.getElementById("lastReading"),
  finalReading: document.getElementById("finalReading"),
  startDate: document.getElementById("startDate"),
  endDate: document.getElementById("endDate"),
  includePrevRounding: document.getElementById("includePrevRounding"),
  roundToEuro: document.getElementById("roundToEuro"),
  consumptionDisplay: document.getElementById("consumptionDisplay"),
  daysDisplay: document.getElementById("daysDisplay"),
  errorBox: document.getElementById("errorBox"),
  resultSection: document.getElementById("resultSection"),
  totalAmount: document.getElementById("totalAmount"),
  badgeMc: document.getElementById("badgeMc"),
  badgeDays: document.getElementById("badgeDays"),
  fixedGross: document.getElementById("fixedGross"),
  varGross: document.getElementById("varGross"),
  ivaTotal: document.getElementById("ivaTotal"),
  imponibileSub: document.getElementById("imponibileSub"),
  breakdownBody: document.getElementById("breakdownBody"),
  copyBtn: document.getElementById("copyBtn"),
  installBtn: document.getElementById("installBtn"),
  chips: document.querySelectorAll(".chip")
};

let lastSummaryText = "";

function daysBetween(startStr, endStr) {
  const s = new Date(startStr + "T00:00:00");
  const e = new Date(endStr + "T00:00:00");
  return Math.round((e - s) / (1000 * 60 * 60 * 24));
}

function updateActiveChip(mc) {
  el.chips.forEach((chip) => {
    chip.classList.toggle("active", Number(chip.dataset.mc) === mc);
  });
}

function calculate() {
  const lastR = Number(el.lastReading.value);
  const finalR = Number(el.finalReading.value);
  const days = daysBetween(el.startDate.value, el.endDate.value);
  const mc = finalR - lastR;

  el.daysDisplay.textContent = days >= 0 ? `${days} giorni` : "Data non valida";
  el.consumptionDisplay.textContent = !Number.isNaN(mc) ? `${mc} mc` : "—";

  if (Number.isNaN(lastR) || Number.isNaN(finalR) || mc < 0) {
    el.errorBox.textContent = "La lettura finale deve essere maggiore o uguale alla lettura precedente.";
    el.errorBox.hidden = false;
    el.resultSection.style.opacity = "0.45";
    return;
  }
  if (days <= 0) {
    el.errorBox.textContent = "La data finale deve essere successiva alla data della lettura precedente.";
    el.errorBox.hidden = false;
    el.resultSection.style.opacity = "0.45";
    return;
  }

  el.errorBox.hidden = true;
  el.resultSection.style.opacity = "1";
  updateActiveChip(mc);

  // 1. Quota fissa Acquedotto
  const qfNet = round2(TARIFFS.quotaFissaGiorno * days);

  // 2. Scaglioni Acquedotto (pro-rata giorni su anno di 365 gg)
  const limit1 = Math.round((TARIFFS.acqScaglione1MaxAnno * days) / 365);
  const limit2 = Math.round((TARIFFS.acqScaglione2DeltaAnno * days) / 365);
  const q1 = Math.min(mc, limit1);
  const q2 = Math.min(Math.max(0, mc - q1), limit2);
  const q3 = Math.max(0, mc - q1 - q2);

  const acq1 = round2(q1 * TARIFFS.acqTariffa1);
  const acq2 = round2(q2 * TARIFFS.acqTariffa2);
  const acq3 = round2(q3 * TARIFFS.acqTariffa3);
  const acqTot = round2(acq1 + acq2 + acq3);

  // 3. Fognatura e Depurazione
  const fog = round2(mc * TARIFFS.fognatura);
  const dep = round2(mc * TARIFFS.depurazione);

  // 4. Oneri perequazione (UI1 + UI2 + UI3) x 3 servizi
  const ui1 = round2(mc * TARIFFS.ui1);
  const ui2 = round2(mc * TARIFFS.ui2);
  const ui3 = round2(mc * TARIFFS.ui3);
  const uiPerServ = round2(ui1 + ui2 + ui3);
  const uiTot = round2(uiPerServ * TARIFFS.uiServizi);

  // 5. Totali IVA 10%
  const imponibile10 = round2(qfNet + acqTot + fog + dep + uiTot);
  const iva10 = round2(imponibile10 * TARIFFS.ivaRate);
  const subTotale = round2(imponibile10 + iva10);

  const prevRound = el.includePrevRounding.checked ? TARIFFS.prevRounding : 0;
  let total = round2(subTotale + prevRound);
  let currentRound = 0;

  if (el.roundToEuro.checked) {
    const roundedTotal = Math.round(total);
    currentRound = round2(roundedTotal - total);
    total = roundedTotal;
  }

  // Split Fisso vs Variabile (IVA 10% inclusa)
  const fixedWithIva = round2(qfNet * (1 + TARIFFS.ivaRate));
  const varWithIva = round2((acqTot + fog + dep + uiTot) * (1 + TARIFFS.ivaRate));

  // Update Hero
  el.totalAmount.textContent = fmtEur(total);
  el.badgeMc.textContent = mc;
  el.badgeDays.textContent = days;
  el.fixedGross.textContent = fmtEur(fixedWithIva);
  el.varGross.textContent = fmtEur(varWithIva);
  el.ivaTotal.textContent = fmtEur(iva10);
  el.imponibileSub.textContent = `Imponibile ${fmtEur(imponibile10)}`;

  // Build Breakdown Rows
  const rows = [
    ["Quota fissa Acquedotto", `${days} gg`, fmtRate(TARIFFS.quotaFissaGiorno), fmtEur(qfNet)],
    ["Acquedotto – Agevolata", `${q1} mc`, fmtRate(TARIFFS.acqTariffa1), fmtEur(acq1)],
    ["Acquedotto – Base", `${q2} mc`, fmtRate(TARIFFS.acqTariffa2), fmtEur(acq2)],
    ["Acquedotto – 1ª eccedenza", `${q3} mc`, fmtRate(TARIFFS.acqTariffa3), fmtEur(acq3)],
    ["Fognatura", `${mc} mc`, fmtRate(TARIFFS.fognatura), fmtEur(fog)],
    ["Depurazione", `${mc} mc`, fmtRate(TARIFFS.depurazione), fmtEur(dep)],
    ["Oneri perequazione (UI1–UI3 × 3)", `${mc} mc`, fmtRate((TARIFFS.ui1 + TARIFFS.ui2 + TARIFFS.ui3) * 3), fmtEur(uiTot)],
    ["Imponibile IVA 10%", "—", "—", fmtEur(imponibile10), "row-subtotal"],
    ["IVA 10%", "10%", "—", fmtEur(iva10), "row-subtotal"]
  ];

  if (prevRound > 0) {
    rows.push(["Arrotondamento precedente (F.C. IVA)", "—", "—", fmtEur(prevRound)]);
  }
  if (el.roundToEuro.checked && currentRound !== 0) {
    rows.push(["Arrotondamento attuale (F.C. IVA)", "—", "—", fmtEur(currentRound)]);
  }
  rows.push(["TOTALE STIMATO", "—", "—", fmtEur(total), "row-total"]);

  el.breakdownBody.innerHTML = rows
    .map(
      ([label, qty, rate, amt, cls = ""]) =>
        `<tr class="${cls}"><td>${label}</td><td class="num">${qty}</td><td class="num">${rate}</td><td class="num">${amt}</td></tr>`
    )
    .join("");

  lastSummaryText = [
    `Calcolo bottetta acqua (${el.startDate.value} → ${el.endDate.value}, ${days} giorni)`,
    `Lettura: ${lastR} → ${finalR} mc (consumo: ${mc} mc)`,
    `Quota fissa (IVA incl.): ${fmtEur(fixedWithIva)}`,
    `Quota variabile (IVA incl.): ${fmtEur(varWithIva)}`,
    `Imponibile IVA 10%: ${fmtEur(imponibile10)} | IVA 10%: ${fmtEur(iva10)}`,
    prevRound > 0 ? `Arrotondamento precedente: ${fmtEur(prevRound)}` : null,
    `TOTALE STIMATO: ${fmtEur(total)}`
  ]
    .filter(Boolean)
    .join("\n");
}

// Event Listeners
[el.lastReading, el.finalReading, el.startDate, el.endDate, el.includePrevRounding, el.roundToEuro].forEach((node) => {
  node.addEventListener("input", calculate);
  node.addEventListener("change", calculate);
});

el.chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const lastR = Number(el.lastReading.value) || 0;
    el.finalReading.value = lastR + Number(chip.dataset.mc);
    calculate();
  });
});

el.copyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(lastSummaryText);
    const original = el.copyBtn.textContent;
    el.copyBtn.textContent = "Copiato!";
    setTimeout(() => (el.copyBtn.textContent = original), 1800);
  } catch {
    alert(lastSummaryText);
  }
});

// PWA Service Worker & Install Prompt
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

let deferredPrompt;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  el.installBtn.hidden = false;
});

el.installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  el.installBtn.hidden = true;
});

// Initial run
calculate();
