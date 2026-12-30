// Presentation only: all projections come from the planner's existing model.
const $ = (selector) => document.querySelector(selector);
const kits = {
  MCI: ["#8ed0f3", "#f7ffff"],
  AVL: ["#782846", "#91d3f6"],
  CHE: ["#1745ab", "#fff"],
  LIV: ["#bb1832", "#f5ce92"],
  ARS: ["#dc292b", "#fff"],
  MUN: ["#bb2135", "#1c2630"],
  TOT: ["#f5f5f0", "#183770"],
  NEW: ["#273537", "#ddd"],
  LEE: ["#fff", "#ecc438"],
  WHU: ["#722840", "#87cfee"],
  BHA: ["#245bb3", "#fff"],
  EVE: ["#25499c", "#fff"],
  NFO: ["#af1c31", "#fff"],
  BOU: ["#a71221", "#111"],
  SUN: ["#d72e43", "#fff"],
  BRE: ["#c91c38", "#fff"],
  CRY: ["#15458a", "#b91942"],
  FUL: ["#fafaf7", "#111"],
  IPS: ["#2c5aa3", "#fff"],
  WOL: ["#e9a500", "#222"],
  SOU: ["#cf2131", "#fff"],
};
export function shirt(club) {
  const key = /^[A-Z]{2,4}$/.test(club) ? club : "FT";
  const [base, trim] = kits[key] || ["#226759", "#fff"];
  return `<svg class="md-shirt" aria-label="Club: ${key}" role="img" viewBox="0 0 88 86">
    <path d="M31 6q13 8 26 0l18 7 12 21-16 9-6-9v46H23V34l-6 9-16-9 12-21Z" fill="${trim}" stroke="#09251f" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M31 6q13 8 26 0l12 5-5 18v50H24V29l-5-18Z" fill="${base}"/>
    <path fill="none" stroke="#12382b" stroke-opacity=".36" stroke-width="1.5" d="M3 30 19 39M69 39l16-9M23 74h42M31 6q13 27 26 0M14 13l9 21m51-21-9 21"/>
    <path fill="none" stroke="${trim}" stroke-width="3" d="M32 7q12 19 24 0"/>
    <rect x="27" y="34" width="34" height="17" fill="#fff" rx="1"/>
    <text x="44" y="46" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="900" fill="#112e25">${key}</text></svg>`;
}
const units = {
  gw: "Puntos",
  h3: "Puntos ponderados",
  h6: "Puntos ponderados",
  value: "Puntos por millón",
};
export function createMatchday({
  state,
  metric,
  fixture,
  renderComparison,
  renderSearch,
  renderModelTables,
  esc,
}) {
  let range = "gw";
  const select = $("#labGw");
  const charts = $("#scoreboard");
  const viewButtons = [...document.querySelectorAll("[data-view]")];
  const switchView = (view) => {
    const comparing = view === "duel";
    $(".lab-layout").hidden = !comparing;
    $(".model-compare").hidden = comparing;
    $(".model-tables").hidden = view !== "tables";
    $(".consensus-builder").hidden = view !== "team";
    $("#sourcePanels").hidden =
      $(".copilot-usage-note").hidden =
      $(".method-grid").hidden =
        view !== "sources";
    $("#filters").hidden = !comparing && view !== "tables";
    $(comparing ? "#playerFilters" : "#tableFilters").append($("#filters"));
    select.hidden = !comparing && view !== "tables";
    $("#copyLabLink").hidden = !comparing;
    $("#labTitle").textContent = {
      duel: "Comparar jugadores",
      tables: "Proyecciones",
      team: "Once de la jornada 1",
      sources: "Fuentes y método",
    }[view];
    $(".pl-hero p").textContent = {
      duel: "Elige hasta cuatro jugadores para comparar su precio, rivales y puntos estimados.",
      tables: "Filtra el catálogo. Elige un nombre para añadirlo a la comparación.",
      team: "Este once usa los datos de la primera jornada, sin importar la jornada del comparador.",
      sources: "Comprueba la fecha y cobertura de cada modelo o importa tus datos.",
    }[view];
    viewButtons.forEach((button) =>
      button.setAttribute("aria-pressed", String(button.dataset.view === view)),
    );
  };
  $("#labSort").value = "gw";
  switchView("duel");
  viewButtons.forEach((button) => (button.onclick = () => switchView(button.dataset.view)));
  $("#showSources").onclick = () => {
    switchView("sources");
    viewButtons.at(-1).focus();
  };
  $("#toFinder").onclick = () => {
    $("#labSearch").focus();
    $("#finder").scrollIntoView({ block: "start" });
  };
  $("#resetFilters").onclick = () => {
    for (const id of ["labPosition", "labMaxPrice", "labSort"]) $("#" + id).selectedIndex = 0;
    $("#labSort").value = "gw";
    $("#labSearch").value = "";
    if (state.workspace) {
      renderSearch();
      renderModelTables();
    }
    $("#labSearch").focus();
  };
  document.querySelectorAll("[data-range]").forEach(
    (button) =>
      (button.onclick = () => {
        if (!state.model) return;
        range = button.dataset.range;
        document
          .querySelectorAll("[data-range]")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
        $("#labSort").value = range;
        renderSearch();
        renderModelTables();
        renderComparison();
      }),
  );
  const last = () => Math.min(38, state.gameweek + { gw: 0, h3: 2, h6: 5, value: 5 }[range]);
  const period = () => "J" + state.gameweek + (last() === state.gameweek ? "" : "–" + last());
  const amount = (p) => Number(metric(p)[range].toFixed(2));
  function headline(player) {
    return `<div class="md-main"><span>${units[range]} · ${period()}</span><strong>${amount(player).toFixed(2)}</strong></div>`;
  }
  function draw(players) {
    $("#clearComparison").disabled = !players.length;
    $("#compareGrid").dataset.count = players.length;
    if (!players.length) {
      charts.replaceChildren();
      return;
    }
    const sorted = players.slice().sort((a, b) => amount(b) - amount(a));
    const [first, second] = sorted;
    const delta = second ? amount(first) - amount(second) : 0;
    const diff = second ? Number((first.price - second.price).toFixed(1)) : 0;
    const lead = !second
      ? "Añade otro jugador para ver la diferencia."
      : `${esc(first.name)} ${delta ? `supera por <b>${delta.toFixed(2)} ${range === "value" ? "pts/M" : "pts"}</b> a` : "empata con"} ${esc(second.name)}${diff === 0 ? " al mismo precio" : ` y cuesta ${Math.abs(diff).toFixed(1)}M ${diff > 0 ? "más" : "menos"}`}.`;
    const weeks = Array.from(
      { length: Math.min(6, 39 - state.gameweek) },
      (_, i) => state.gameweek + i,
    );
    const series = players.map((p) =>
      weeks.map((w) => ({ score: state.model.projection(p, w), match: fixture(p, w) })),
    );
    const max = Math.max(1, ...series.flat().map((r) => r.score));
    const legend = players
      .map((p, i) => `<span class="md-key series${i}">${esc(p.name)}</span>`)
      .join("");
    const cols = weeks
      .map(
        (week, j) =>
          `<button type="button" data-week="${week}" aria-pressed="${j === 0}" aria-label="Ver jornada ${week}"><span class="md-bars">${players.map((p, i) => `<i class="series${i}" style="height:${(Math.max(0, series[i][j].score) * 100) / max}%"></i>`).join("")}</span>J${week}</button>`,
      )
      .join("");
    charts.innerHTML = `<div class="md-lead">${lead}<small>${range === "gw" ? "FanTeam · " + period() : "Las jornadas cercanas pesan más." + (range === "value" ? " Se divide la proyección de hasta seis jornadas entre el precio." : "")}</small></div>
      <section class="md-chart"><h2>Puntos por jornada</h2><p>Selecciona una jornada para ver el rival y los puntos de cada jugador.</p><div class="md-legend">${legend}</div>
      <div class="md-columns">${cols}</div><div class="md-detail"></div></section>`;
    const buttons = [...charts.querySelectorAll("[data-week]")];
    function inspect(j) {
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === j)));
      $(".md-detail").innerHTML = players
        .map((p, i) => {
          const { match, score } = series[i][j];
          const game = match
            ? `${match.home ? "Local vs." : "Visita a"} ${esc(match.oppName || match.opp)}`
            : "Sin rival registrado";
          return `<div><span class="md-key series${i}">${esc(p.name)}</span><small>J${weeks[j]} · ${game}</small><b>${score.toFixed(2)} pts</b></div>`;
        })
        .join("");
    }
    buttons.forEach((button, i) => (button.onclick = () => inspect(i)));
    inspect(0);
  }
  return {
    headline,
    draw,
    score: (current) => {
      const sort = $("#labSort").value;
      if (sort === "price") return current.price.toFixed(1) + "M";
      if (sort === "confidence") return Math.round(current.confidence) + "%";
      return current[sort].toFixed(2);
    },
    order: (count) => {
      const label = {
        h3: "Puntos · 3 J",
        value: "Pts / M · 6 J",
        h6: "Puntos · 6 J",
        gw: "Puntos · J" + state.gameweek,
        price: "Precio",
        confidence: "Confianza",
      }[$("#labSort").value];
      $("#orderLabel").textContent = count > 60 ? `${label} · primeros 60` : label;
    },
    reveal: (id) => {
      const changed = $(".lab-layout").hidden;
      if (changed) switchView("duel");
      const card = $(`[data-player-card="${id}"]`);
      if (card) {
        card.tabIndex = -1;
        card.focus({ preventScroll: true });
        if (
          changed ||
          matchMedia("(max-width: 900px)").matches ||
          card.getBoundingClientRect().top < 0
        )
          card.scrollIntoView({ block: "center" });
      }
    },
  };
}
