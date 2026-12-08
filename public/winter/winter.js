/* KDBC Winter Foundation 2027: page logic. Data stays in localStorage on the paddler's device. */
(function () {
  const plan = window.KDBC_WINTER;
  const STORE = "kdbc-winter-2027-log";
  const DAY = 86400000;
  const startUtc = Date.UTC(2027, 1, 1);
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function weekStart(n) { return new Date(startUtc + (n - 1) * 7 * DAY); }
  function fmt(date) { return `${date.getUTCDate()} ${date.toLocaleDateString("en-CA", { month: "short", timeZone: "UTC" })}`; }
  function blockFor(n) { return plan.blocks.find((b) => b.weeks.includes(n)); }
  function currentWeek(now = new Date()) {
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((today - startUtc) / (7 * DAY)) + 1;
  }

  function sessionsFor(n) {
    const block = blockFor(n);
    const w = block.weeks.indexOf(n);
    const sets = block.volume.sets[w];
    const strength = block.strength.map((s, i) => ({
      id: `s${i + 1}`,
      title: s.title,
      minutes: s.minutes + 10,
      rpe: w === 3 ? "5 to 6" : "6 to 7",
      detail: s.circuit ? `${sets} rounds. ${s.rule}` : `${sets} sets of each. Rest 60 to 90 s between sets.`,
      items: s.items
    }));
    const aerobic = block.aerobic.map((a, i) => ({
      id: `a${i + 1}`,
      title: a.title,
      minutes: a.minutes[w] + 10,
      rpe: a.rpe,
      detail: a.text(a.minutes[w], w),
      items: []
    }));
    if (plan.testWeeks.includes(n)) {
      strength[0] = { id: "s1", title: plan.test.title, minutes: plan.test.minutes, rpe: plan.test.rpe, detail: plan.test.note, items: plan.test.items, test: true };
    }
    return [strength[0], aerobic[0], strength[1], aerobic[1]];
  }

  function load() { try { return JSON.parse(localStorage.getItem(STORE) || "{}"); } catch { return {}; } }
  function save(data) { localStorage.setItem(STORE, JSON.stringify(data)); }

  let week = Math.min(plan.weeks, Math.max(1, currentWeek()));

  function renderPicker() {
    const select = $("weekSelect");
    select.innerHTML = Array.from({ length: plan.weeks }, (_, i) => {
      const n = i + 1;
      const b = blockFor(n);
      return `<option value="${n}">Week ${n} · ${fmt(weekStart(n))} · ${b.id}${plan.testWeeks.includes(n) ? " · test day" : ""}</option>`;
    }).join("");
    select.value = String(week);
    const now = currentWeek();
    $("weekHint").textContent = now < 1
      ? `Foundation starts Monday 1 Feb 2027. Have a look around before then.`
      : now > plan.weeks
        ? "Foundation is finished. Water week 1 starts Monday 26 Apr."
        : `Today is in week ${now}.`;
  }

  function renderWeek() {
    const block = blockFor(week);
    const w = block.weeks.indexOf(week);
    const sessions = sessionsFor(week);
    const lighter = w === 3 ? `<p class="flag">Lighter week: fewer sets and the same weights as last week. Let your body catch up.</p>` : "";
    const test = plan.testWeeks.includes(week) ? `<p class="flag test">Test week. Your coach will confirm the time and place of the test day.</p>` : "";
    $("week").innerHTML = `
      <div class="week-head">
        <p class="eyebrow">Week ${week} of ${plan.weeks} · from ${fmt(weekStart(week))}</p>
        <h2>Block ${block.id}: ${esc(block.name)}</h2>
        <p>${esc(block.aim)}</p>
        ${test}${lighter}
      </div>
      <details class="card prehab"><summary><h3>${esc(plan.prehab.title)}</h3></summary><ul>${plan.prehab.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></details>
      ${sessions.map((s) => `
        <article class="card session${s.test ? " is-test" : ""}">
          <h3>${esc(s.title)}</h3>
          <p class="meta">About ${s.minutes} min with prehab · RPE ${esc(s.rpe)}</p>
          <p>${esc(s.detail)}</p>
          ${s.items.length ? `<ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
        </article>`).join("")}
      <p class="spread">Spread the four sessions over the week, with a strength session and an aerobic session on different days when you can.</p>`;
    renderLog();
  }

  function renderLog() {
    const data = load();
    const entry = data[week] || {};
    const sessions = sessionsFor(week);
    $("logRows").innerHTML = sessions.map((s) => {
      const row = entry[s.id] || {};
      return `
        <fieldset class="log-row" data-id="${s.id}">
          <legend>${esc(s.title)}</legend>
          <label class="check"><input type="checkbox" data-field="done" ${row.done ? "checked" : ""}> Done</label>
          <label>Minutes <input type="number" inputmode="numeric" min="0" max="300" data-field="minutes" value="${row.minutes ?? ""}" placeholder="${s.minutes}"></label>
          <label>RPE <select data-field="rpe"><option value="">-</option>${Array.from({ length: 10 }, (_, i) => `<option ${Number(row.rpe) === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label>
          <label class="note">Note <input type="text" maxlength="140" data-field="note" value="${esc(row.note ?? "")}" placeholder="Pain, swaps, how it felt"></label>
        </fieldset>`;
    }).join("");
    renderTotal();
  }

  function weekTotals(n, data = load()) {
    const entry = data[n] || {};
    let done = 0, minutes = 0, total = 0;
    for (const s of sessionsFor(n)) {
      const row = entry[s.id];
      if (!row || !row.done) continue;
      done += 1;
      const m = Number(row.minutes) || 0;
      minutes += m;
      total += m * (Number(row.rpe) || 0);
    }
    return { done, minutes, load: total };
  }

  function renderTotal() {
    const t = weekTotals(week);
    $("logTotal").textContent = `${t.done} of 4 sessions done · ${t.minutes} min · load ${t.load} (minutes × RPE)`;
  }

  function onLogChange(event) {
    const field = event.target.dataset.field;
    const row = event.target.closest(".log-row");
    if (!field || !row) return;
    const data = load();
    data[week] = data[week] || {};
    const current = data[week][row.dataset.id] || {};
    current[field] = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    // Entering minutes or RPE marks the session done.
    if ((field === "minutes" || field === "rpe") && event.target.value !== "") {
      current.done = true;
      row.querySelector("[data-field=done]").checked = true;
    }
    data[week][row.dataset.id] = current;
    save(data);
    renderTotal();
  }

  function summaryText() {
    const data = load();
    const entry = data[week] || {};
    const t = weekTotals(week, data);
    const lines = [`KDBC Winter Foundation, week ${week} (from ${fmt(weekStart(week))}), block ${blockFor(week).id}`];
    for (const s of sessionsFor(week)) {
      const row = entry[s.id] || {};
      lines.push(`${s.title}: ${row.done ? `done, ${row.minutes || "?"} min, RPE ${row.rpe || "?"}` : "not done"}${row.note ? `. ${row.note}` : ""}`);
    }
    lines.push(`Total: ${t.done}/4 sessions, ${t.minutes} min, load ${t.load}`);
    return lines.join("\n");
  }

  function notice(text) { $("notice").textContent = text; setTimeout(() => { $("notice").textContent = ""; }, 3500); }

  async function copySummary() {
    const text = summaryText();
    try { await navigator.clipboard.writeText(text); notice("Copied. Paste it into a message to your coach."); }
    catch { window.prompt("Copy this summary:", text); }
  }

  function downloadCsv() {
    const data = load();
    const rows = [["week", "week_start", "block", "session", "done", "minutes", "rpe", "load", "note"]];
    for (let n = 1; n <= plan.weeks; n += 1) {
      for (const s of sessionsFor(n)) {
        const row = (data[n] || {})[s.id];
        if (!row) continue;
        const m = Number(row.minutes) || 0, r = Number(row.rpe) || 0;
        rows.push([n, weekStart(n).toISOString().slice(0, 10), blockFor(n).id, s.title, row.done ? "yes" : "no", m || "", r || "", row.done ? m * r : "", row.note || ""]);
      }
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "kdbc-winter-2027-log.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  $("weekSelect").addEventListener("change", (e) => { week = Number(e.target.value); renderWeek(); });
  $("todayBtn").addEventListener("click", () => { week = Math.min(plan.weeks, Math.max(1, currentWeek())); $("weekSelect").value = String(week); renderWeek(); });
  $("logRows").addEventListener("change", onLogChange);
  $("copyBtn").addEventListener("click", copySummary);
  $("csvBtn").addEventListener("click", downloadCsv);

  window.addEventListener("beforeprint", () => document.querySelectorAll("details").forEach((d) => { d.open = true; }));

  window.KDBC_WINTER_TEST = { sessionsFor, currentWeek, weekTotals, summaryText };
  renderPicker();
  renderWeek();
})();
