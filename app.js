import { DEMO_PLAN_ID, createDemoBackend, openBackend, slugify } from "./store.js";
import { applyStaticText, locale, t, toggleLanguage } from "./i18n.js";
import { countDays, mondayOffset, parseDateKey, toDateKey, weekdayLabels } from "./dates.js";
import { attachDatePicker, refreshDatePickers } from "./datepicker.js";

const ME_PREFIX = "selector-de-fechas:me:";
const RECENT_KEY = "selector-de-fechas:recent";
const MAX_RANGE_DAYS = 366;
const MAX_TRIP_DAYS = 31;
const MAX_PEOPLE = 50;
const STARTING_ROWS = 3;
// Avatar colours: all light enough for a black initial on top.
const COLORS = [
  "#ff5b3a",
  "#7d97ff",
  "#3ccb8c",
  "#ffb3d1",
  "#ffd84d",
  "#a98bff",
  "#5fd3f3",
  "#ff9f43",
  "#b8e986",
  "#f78fb3",
];

const $ = (selector) => document.querySelector(selector);
const els = {
  landing: $("#landing"),
  createForm: $("#create-form"),
  createTitle: $("#create-title"),
  createStart: $("#create-start"),
  createEnd: $("#create-end"),
  createLength: $("#create-length"),
  createDatesError: $("#create-dates-error"),
  createMe: $("#create-me"),
  createOthers: $("#create-others"),
  addPersonRow: $("#add-person-row"),
  createSubmit: $("#create-submit"),
  recentPlans: $("#recent-plans"),
  recentList: $("#recent-list"),
  notice: $("#notice"),
  topbar: $("#topbar"),
  title: $("#trip-title"),
  start: $("#start-date"),
  end: $("#end-date"),
  length: $("#trip-length"),
  identityPanel: $("#identity-panel"),
  userGrid: $("#user-grid"),
  notInList: $("#not-in-list"),
  joinForm: $("#join-form"),
  joinName: $("#join-name"),
  coverSummary: $("#cover-summary"),
  calendarSubtitle: $("#calendar-subtitle"),
  calendar: $("#calendar"),
  peopleCount: $("#people-count"),
  activePerson: $("#active-person-label"),
  currentUserAvatar: $("#current-user-avatar"),
  currentUserName: $("#current-user-name"),
  changeUser: $("#change-user"),
  paintModes: $("#paint-modes"),
  fillUnmarked: $("#fill-unmarked"),
  bestWindows: $("#best-windows"),
  bestCount: $("#best-count"),
  stats: $("#stats"),
  shareLink: $("#share-link"),
  sharePanel: $("#share-panel"),
  shareUrl: $("#share-url"),
  copyShareUrl: $("#copy-share-url"),
  exportJson: $("#export-json"),
  toast: $("#toast"),
};

// The app's own date pickers replace the browser's calendar popup (see datepicker.js).
const dateTriggers = {
  createStart: attachDatePicker(els.createStart, { role: "start", partner: els.createEnd }),
  createEnd: attachDatePicker(els.createEnd, { role: "end", partner: els.createStart }),
  start: attachDatePicker(els.start, { role: "start", partner: els.end }),
  end: attachDatePicker(els.end, { role: "end", partner: els.start }),
};

const planId = new URLSearchParams(window.location.search).get("plan")?.trim() || null;
const isDemo = planId === DEMO_PLAN_ID;

let backend = null;
let state = {
  status: planId ? "loading" : "landing", // landing | loading | ready | missing | error
  title: "",
  startDate: "",
  endDate: "",
  tripLength: 4,
  people: [],
  availability: {},
  meId: planId && !isDemo ? localStorage.getItem(ME_PREFIX + planId) : null,
  creatorId: null,
  paintMode: "yes",
};
let dragFrom = null; // last day painted while the mouse button is held down
let bestWindows = []; // ranked trip windows, worked out once per render
let bestDays = new Set(); // days of the top-ranked window, outlined in the calendar
let planSaveTimer = null;

// ---------------------------------------------------------------------------
// Boot

async function start() {
  applyStaticText();
  prefillCreateForm();
  render();
  backend = isDemo ? createDemoBackend((year) => t("demo.title", year)) : await openBackend();

  if (!planId) {
    render();
    return;
  }

  backend.watchPlan(planId, applySnapshot, (error) => {
    console.error(error);
    state.status = "error";
    render();
  });
}

function applySnapshot({ plan, people }) {
  if (!plan) {
    state.status = "missing";
    render();
    return;
  }

  const editing = document.activeElement;
  state.status = "ready";
  if (editing !== els.title) state.title = plan.title;
  if (editing !== els.start) state.startDate = plan.startDate;
  if (editing !== els.end) state.endDate = plan.endDate;
  if (editing !== els.length) state.tripLength = plan.tripLength;
  state.creatorId = plan.creatorId || null;

  // Alphabetical, so everyone finds their name quickly; colours depend on the id,
  // so they don't shift when someone joins.
  state.people = people
    .map((person) => ({ id: person.id, name: person.name, color: colorFor(person.id) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale(), { sensitivity: "base" }));
  state.availability = Object.fromEntries(people.map((person) => [person.id, { ...person.days }]));
  if (state.meId && !state.people.some((person) => person.id === state.meId)) state.meId = null;

  if (!isDemo) rememberPlan(planId, plan.title);
  render();
}

// ---------------------------------------------------------------------------
// Rendering

function render() {
  const { status } = state;
  document.body.dataset.view = status;
  els.landing.hidden = !["landing", "missing", "error"].includes(status);
  els.topbar.hidden = status !== "ready";
  renderNotice();

  if (status === "landing" || status === "missing" || status === "error") {
    renderRecentPlans();
    return;
  }
  if (status !== "ready") return;

  const active = getActivePerson();
  document.body.classList.toggle("needs-identity", !active);
  els.identityPanel.hidden = Boolean(active);
  if (document.activeElement !== els.title) els.title.value = state.title;
  if (document.activeElement !== els.start) els.start.value = state.startDate;
  if (document.activeElement !== els.end) els.end.value = state.endDate;
  if (document.activeElement !== els.length) els.length.value = state.tripLength;
  document.title = `${state.title || t("plan.untitled")} · Selector de fechas`;

  bestWindows = getBestWindows(getDateRange());
  bestDays = new Set(bestWindows[0]?.days || []);
  renderIdentity();
  renderPlanLock();
  renderCurrentUser(active);
  renderModes();
  renderCalendar(active);
  renderSummary();
}

function renderNotice() {
  let key = { loading: "notice.loading", missing: "notice.missing", error: "notice.error" }[state.status];
  let tone = state.status === "loading" ? "info" : "warning";

  if (state.status === "ready" && isDemo) {
    key = "notice.demo";
    tone = "info";
  } else if (backend?.kind === "local" && (state.status === "ready" || state.status === "landing")) {
    key = "notice.local";
    tone = "info";
  }

  els.notice.hidden = !key;
  els.notice.textContent = key ? t(key) : "";
  els.notice.dataset.tone = tone;
}

function renderRecentPlans() {
  const recent = readRecentPlans();
  els.recentPlans.hidden = !recent.length;
  els.recentList.innerHTML = recent
    .map((item) => `<li><a href="?plan=${encodeURIComponent(item.id)}">${escapeHtml(item.title || item.id)}</a></li>`)
    .join("");
}

function renderIdentity() {
  els.userGrid.innerHTML = state.people.length
    ? state.people
        .map(
          (person) => `
            <button class="user-choice" type="button" data-person-id="${escapeHtml(person.id)}" style="--user-color:${person.color}">
              <span class="user-avatar" aria-hidden="true">${escapeHtml(initial(person.name))}</span>
              <strong>${escapeHtml(person.name)}</strong>
            </button>
          `,
        )
        .join("")
    : `<p class="empty-state">${t("identity.empty")}</p>`;

  // With nobody on the list, adding yourself is the only way in.
  if (!state.people.length) showJoinForm(false);
}

function renderCurrentUser(active) {
  els.peopleCount.textContent = t("people", state.people.length);
  els.activePerson.textContent = active ? active.name : t("mark.none");
  els.currentUserName.textContent = active ? active.name : t("mark.none");
  els.currentUserAvatar.textContent = active ? initial(active.name) : "";
  els.currentUserAvatar.style.background = active ? active.color : "var(--line)";
}

// Only the creator edits the title and dates; everyone else sees them locked.
function renderPlanLock() {
  const creator = getCreator();
  const locked = !canEditPlan();
  els.title.readOnly = locked;
  els.length.readOnly = locked;
  for (const field of [els.title, dateTriggers.start, dateTriggers.end, els.length]) {
    field.classList.toggle("is-locked", locked);
  }
  document.querySelectorAll("[data-lock-pill]").forEach((pill) => {
    pill.hidden = !locked;
    pill.querySelector("span").textContent = creator ? t("lock.pill", creator.name) : "";
  });
}

function renderModes() {
  els.paintModes.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-checked", String(button.dataset.mode === state.paintMode));
  });
  els.calendar.dataset.mode = state.paintMode; // tints the week buttons
  els.fillUnmarked.disabled = !getUnmarkedDays().length;
}

function renderCalendar(active) {
  const dates = getDateRange();
  els.calendarSubtitle.textContent = dates.length
    ? formatRange(state.startDate, state.endDate)
    : t("calendar.invalid");
  els.calendar.innerHTML = groupByMonth(dates)
    .map((month) => renderMonth(month, active))
    .join("");
}

function renderMonth(month, active) {
  const firstDate = parseDateKey(month.days[0]);
  const lastDate = parseDateKey(month.days[month.days.length - 1]);
  const padCount = mondayOffset(firstDate);
  const cells = [
    ...Array.from({ length: padCount }, () => `<div class="day-pad" aria-hidden="true"></div>`),
    ...month.days.map((dateKey) => renderDay(dateKey, active)),
  ];
  // Each row starts with a button that marks that week's days in one go.
  const rows = [];
  for (let index = 0; index < cells.length; index += 7) {
    const week = month.days.slice(Math.max(0, index - padCount), index - padCount + 7);
    const label = t("week.fill", formatRange(week[0], week[week.length - 1]));
    rows.push(`
      <button class="week-fill" type="button" data-from="${week[0]}" data-to="${week[week.length - 1]}"
        aria-label="${label}" title="${label}">
        <svg class="icon" aria-hidden="true"><use href="#icon-arrow"></use></svg>
      </button>
      ${cells.slice(index, index + 7).join("")}`);
  }
  const monthName = new Intl.DateTimeFormat(locale(), { month: "long", year: "numeric" }).format(firstDate);

  return `
    <article class="month">
      <div class="month-title">
        <strong>${capitalize(monthName)}</strong>
        <span>${firstDate.getDate()}-${lastDate.getDate()}</span>
      </div>
      <div class="weekday-grid">
        <div class="weekday" aria-hidden="true"></div>
        ${weekdayLabels().map((day) => `<div class="weekday">${day}</div>`).join("")}
      </div>
      <div class="days-grid">${rows.join("")}</div>
    </article>
  `;
}

function renderDay(dateKey, active) {
  const date = parseDateKey(dateKey);
  const aggregate = getAggregate(dateKey);
  const ratio = state.people.length ? aggregate.yes / state.people.length : 0;
  const status = active ? state.availability[active.id]?.[dateKey] : null;
  const totalMarked = aggregate.yes + aggregate.no;
  const scoreLabel = totalMarked ? `${aggregate.yes}/${state.people.length}` : "--";
  const statusMarkup = status ? `<span class="day-status ${status}">${status === "yes" ? "✓" : "×"}</span>` : "";
  const title = t("day.title", { date: formatLongDate(dateKey), yes: aggregate.yes, no: aggregate.no });

  return `
    <button
      class="day-cell heat-${heatLevel(ratio)} ${isWeekend(date) ? "is-weekend" : ""} ${bestDays.has(dateKey) ? "is-best" : ""}"
      type="button"
      data-date="${dateKey}"
      title="${escapeHtml(title)}"
      aria-label="${escapeHtml(title)}"
    >
      <span class="day-number">${date.getDate()}</span>
      <span class="day-score">${scoreLabel}</span>
      ${statusMarkup}
    </button>
  `;
}

function renderSummary() {
  const dates = getDateRange();
  const stats = getStats(dates);
  const best = bestWindows.slice(0, 6);
  const people = t("people", stats.people);

  els.coverSummary.textContent = best.length
    ? t("summary.best", { people, range: formatRange(best[0].start, best[0].end), count: best[0].canGo })
    : t("summary.none", { people, percent: stats.markedPercent });
  els.bestCount.textContent = best.length ? `${best.length}` : "";
  els.bestWindows.innerHTML = best.length
    ? best.map(renderWindow).join("")
    : `<p class="empty-state">${t("best.empty")}</p>`;

  els.stats.innerHTML = `
    <div class="stat"><strong>${stats.people}</strong><span>${t("stats.people")}</span></div>
    <div class="stat"><strong>${stats.markedPercent}%</strong><span>${t("stats.marked")}</span></div>
    <div class="stat"><strong>${stats.bestDayCount}</strong><span>${t("stats.bestDay")}</span></div>
    <div class="stat"><strong>${stats.totalResponses}</strong><span>${t("stats.responses")}</span></div>
  `;
}

function renderWindow(windowItem) {
  const heatline = windowItem.days
    .map((dateKey) => {
      const ratio = state.people.length ? getAggregate(dateKey).yes / state.people.length : 0;
      return `<i class="${heatLevel(ratio)}"></i>`;
    })
    .join("");
  const notes = [];
  if (windowItem.blocked) notes.push(t("window.blocked", windowItem.blocked));
  if (windowItem.pending) notes.push(t("window.pending", windowItem.pending));
  const peopleLine = notes.length ? notes.join(" · ") : t("window.everyone");

  return `
    <article class="window-card">
      <div class="window-topline">
        <div>
          <div class="window-date">${formatRange(windowItem.start, windowItem.end)}</div>
          <p class="window-meta">${t("window.canGo", { count: windowItem.canGo, total: state.people.length })}</p>
        </div>
        <span class="window-score">${windowItem.percent}%</span>
      </div>
      <div class="window-heatline" style="--days:${windowItem.days.length}">${heatline}</div>
      <p class="window-people">${peopleLine}</p>
    </article>
  `;
}

// ---------------------------------------------------------------------------
// Ranking

function getBestWindows(dates) {
  const length = clamp(Number(state.tripLength) || 1, 1, Math.max(1, dates.length));
  if (dates.length < length || !state.people.length) return [];

  // A window only counts the people who can go on every one of its days: a single
  // "can't" (a wedding, an exam) rules someone out of the whole trip, not just that day.
  const total = state.people.length;
  const windows = [];
  for (let startIndex = 0; startIndex <= dates.length - length; startIndex += 1) {
    const days = dates.slice(startIndex, startIndex + length);
    let canGo = 0;
    let blocked = 0;
    state.people.forEach((person) => {
      const marks = days.map((day) => state.availability[person.id]?.[day]);
      if (marks.every((mark) => mark === "yes")) canGo += 1;
      else if (marks.includes("no")) blocked += 1;
    });

    if (canGo > 0) {
      windows.push({
        start: days[0],
        end: days[days.length - 1],
        days,
        canGo,
        blocked,
        pending: total - canGo - blocked, // no "can't", but some days still unmarked
        percent: Math.round((canGo / total) * 100),
      });
    }
  }

  // Most people who can make the whole trip first; then the fewest ruled out, since
  // the pending ones may still say yes; then the earliest.
  return windows.sort((a, b) => b.canGo - a.canGo || a.blocked - b.blocked || a.start.localeCompare(b.start));
}

function getStats(dates) {
  const aggregates = dates.map(getAggregate);
  const markedDays = aggregates.filter((item) => item.yes + item.no > 0).length;
  return {
    people: state.people.length,
    markedPercent: dates.length ? Math.round((markedDays / dates.length) * 100) : 0,
    bestDayCount: aggregates.reduce((best, item) => Math.max(best, item.yes), 0),
    totalResponses: aggregates.reduce((sum, item) => sum + item.yes + item.no, 0),
  };
}

function getAggregate(dateKey) {
  const result = { yes: 0, no: 0 };
  state.people.forEach((person) => {
    const status = state.availability[person.id]?.[dateKey];
    if (status === "yes") result.yes += 1;
    if (status === "no") result.no += 1;
  });
  return result;
}

// ---------------------------------------------------------------------------
// Actions

function paintDays(dateKeys, nextStatus = state.paintMode) {
  const active = getActivePerson();
  if (!active) {
    showToast(t("toast.pickFirst"));
    return 0;
  }

  const days = (state.availability[active.id] ||= {});
  const changed = dateKeys.filter((dateKey) => {
    const current = days[dateKey];
    return nextStatus === "clear" ? Boolean(current) : current !== nextStatus;
  });
  if (!changed.length) return 0;

  changed.forEach((dateKey) => {
    if (nextStatus === "clear") delete days[dateKey];
    else days[dateKey] = nextStatus;
  });
  render();

  const changes = Object.fromEntries(changed.map((dateKey) => [dateKey, nextStatus]));
  backend.setDays(planId, active.id, changes).catch((error) => {
    console.error(error);
    showToast(t("toast.saveMarkFailed"));
  });
  return changed.length;
}

// Days in the range the active person hasn't marked either way yet.
function getUnmarkedDays() {
  const active = getActivePerson();
  if (!active) return [];
  const days = state.availability[active.id] || {};
  return getDateRange().filter((dateKey) => !days[dateKey]);
}

// Every day between two dates, both included, in calendar order.
function daysBetween(fromKey, toKey) {
  const [first, last] = fromKey <= toKey ? [fromKey, toKey] : [toKey, fromKey];
  return getDateRange().filter((dateKey) => dateKey >= first && dateKey <= last);
}

function queuePlanSave() {
  clearTimeout(planSaveTimer);
  planSaveTimer = setTimeout(async () => {
    try {
      await backend.updatePlan(planId, {
        title: state.title.trim().slice(0, 60) || t("plan.untitled"),
        startDate: state.startDate,
        endDate: state.endDate,
        tripLength: state.tripLength,
      });
    } catch (error) {
      console.error(error);
      showToast(t("toast.savePlanFailed"));
    }
  }, 450);
}

async function createPlan(event) {
  event.preventDefault();
  const title = els.createTitle.value.replace(/\s+/g, " ").trim().slice(0, 60);
  const startDate = els.createStart.value;
  const endDate = els.createEnd.value;
  const tripLength = Number(els.createLength.value);
  const me = cleanName(els.createMe.value);
  const nameInputs = [els.createMe, ...els.createOthers.querySelectorAll("input")];
  const names = nameInputs.map((input) => cleanName(input.value)).filter(Boolean);

  if (!title) {
    showToast(t("toast.needTitle"));
    els.createTitle.focus();
    return;
  }
  const datesProblem = checkPlanDates(startDate, endDate, tripLength);
  if (datesProblem) {
    showToast(datesProblem.message);
    showCreateDatesProblem(datesProblem).focus();
    return;
  }
  if (!me) {
    showToast(t("toast.needName"));
    els.createMe.focus();
    return;
  }
  // Two people with the same name couldn't tell which one is them: ask to change one.
  let firstSpelling = "";
  const repeated = nameInputs.find((input, index) => {
    const name = cleanName(input.value);
    const earlier = name && nameInputs.slice(0, index).find((other) => sameName(cleanName(other.value), name));
    if (earlier) firstSpelling = cleanName(earlier.value);
    return Boolean(earlier);
  });
  if (repeated) {
    showToast(t("names.duplicate", firstSpelling));
    repeated.setAttribute("aria-invalid", "true");
    repeated.focus();
    return;
  }
  if (names.length > MAX_PEOPLE) {
    showToast(t("toast.tooMany", MAX_PEOPLE));
    return;
  }

  els.createSubmit.disabled = true;
  try {
    const { planId: newPlanId, personIds } = await backend.createPlan({ title, startDate, endDate, tripLength }, names);
    // The creator is the first name: they land in the plan already selected.
    localStorage.setItem(ME_PREFIX + newPlanId, personIds[0]);
    rememberPlan(newPlanId, title);
    window.location.search = `?plan=${encodeURIComponent(newPlanId)}`;
  } catch (error) {
    console.error(error);
    showToast(t("toast.createFailed"));
    els.createSubmit.disabled = false;
  }
}

function addPersonRow({ focus = false } = {}) {
  const label = escapeHtml(t("create.personPlaceholder"));
  const remove = escapeHtml(t("create.removePerson"));
  const row = document.createElement("div");
  row.className = "person-row";
  row.innerHTML = `
    <input maxlength="40" placeholder="${label}" aria-label="${label}" />
    <button class="icon-button" type="button" data-remove-row title="${remove}" aria-label="${remove}">
      <svg class="icon"><use href="#icon-x"></use></svg>
    </button>
  `;
  els.createOthers.append(row);
  if (focus) row.querySelector("input").focus();
}

async function joinPlan(event) {
  event.preventDefault();
  const name = cleanName(els.joinName.value);
  if (!name) return;

  const existing = state.people.find((person) => sameName(person.name, name));
  if (existing) {
    showToast(t("names.taken", existing.name));
    els.joinName.setAttribute("aria-invalid", "true");
    els.joinName.focus();
    return;
  }
  if (state.people.length >= MAX_PEOPLE) {
    showToast(t("toast.planFull", MAX_PEOPLE));
    return;
  }

  try {
    const personId = await backend.addPerson(planId, name);
    els.joinName.value = "";
    els.joinForm.hidden = true;
    els.notInList.hidden = false;
    selectPerson(personId);
  } catch (error) {
    console.error(error);
    showToast(t("toast.joinFailed"));
  }
}

function showJoinForm(focus = true) {
  els.joinForm.hidden = false;
  els.notInList.hidden = true;
  if (focus) els.joinName.focus();
}

function selectPerson(personId) {
  state.meId = personId;
  if (!isDemo && personId) localStorage.setItem(ME_PREFIX + planId, personId);
  else if (!isDemo) localStorage.removeItem(ME_PREFIX + planId);
  render();
  const active = getActivePerson();
  if (active) showToast(t("toast.markingAs", active.name));
}

function switchLanguage() {
  toggleLanguage();
  if (isDemo && state.startDate) state.title = t("demo.title", Number(state.startDate.slice(0, 4)));
  refreshDatePickers();
  if (!els.createDatesError.hidden) showCreateDatesProblem(checkCreateDates());
  els.createOthers.querySelectorAll(".person-row").forEach((row) => {
    const label = t("create.personPlaceholder");
    const input = row.querySelector("input");
    input.placeholder = label;
    input.setAttribute("aria-label", label);
    const remove = row.querySelector("[data-remove-row]");
    remove.title = t("create.removePerson");
    remove.setAttribute("aria-label", t("create.removePerson"));
  });
  render();
}

function exportState() {
  const data = {
    title: state.title,
    startDate: state.startDate,
    endDate: state.endDate,
    tripLength: state.tripLength,
    people: state.people.map((person) => ({
      name: person.name,
      days: state.availability[person.id] || {},
    })),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${slugify(state.title || "plan")}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(t(backend?.kind === "local" ? "toast.copiedLocal" : "toast.copied"));
  } catch (error) {
    els.shareUrl.select();
    showToast(t("toast.copyReady"));
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("is-visible");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => els.toast.classList.remove("is-visible"), 2600);
}

// ---------------------------------------------------------------------------
// Helpers

// The person who created the plan; null for plans saved before this existed.
function getCreator() {
  return state.people.find((person) => person.id === state.creatorId) || null;
}

// Plans without a known creator stay editable by everyone, as they were.
function canEditPlan() {
  const creator = getCreator();
  return !creator || state.meId === creator.id;
}

function getActivePerson() {
  return state.people.find((person) => person.id === state.meId) || null;
}

function prefillCreateForm() {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 2, 0);
  els.createStart.value = toDateKey(start);
  els.createEnd.value = toDateKey(end);
  els.createLength.value = 4;
  els.createOthers.innerHTML = "";
  for (let index = 0; index < STARTING_ROWS; index += 1) addPersonRow();
}

// Checks a plan's dates and trip length. Returns null when they work, or the message
// to show and the field to fix: "start", "end" or "length".
function checkPlanDates(startDate, endDate, tripLength) {
  if (!startDate) return { message: t("range.missing"), field: "start" };
  if (!endDate) return { message: t("range.missing"), field: "end" };
  if (startDate > endDate) return { message: t("range.order"), field: "end" };
  const days = countDays(startDate, endDate);
  if (days > MAX_RANGE_DAYS) return { message: t("range.tooLong"), field: "end" };
  if (!Number.isInteger(tripLength) || tripLength < 1 || tripLength > MAX_TRIP_DAYS) {
    return { message: t("range.length", MAX_TRIP_DAYS), field: "length" };
  }
  if (tripLength > days) return { message: t("range.tooShort", { days, length: tripLength }), field: "length" };
  return null;
}

function checkCreateDates() {
  return checkPlanDates(els.createStart.value, els.createEnd.value, Number(els.createLength.value));
}

// Shows the problem under the create form's dates and marks the field to fix
// (or clears both when problem is null). Returns that field.
function showCreateDatesProblem(problem) {
  const fields = { start: dateTriggers.createStart, end: dateTriggers.createEnd, length: els.createLength };
  els.createDatesError.hidden = !problem;
  els.createDatesError.textContent = problem?.message || "";
  for (const [name, field] of Object.entries(fields)) {
    if (problem?.field === name) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }
  return fields[problem?.field];
}

function sameName(a, b) {
  return a.localeCompare(b, locale(), { sensitivity: "base" }) === 0;
}

function cleanName(value) {
  return value.replace(/\s+/g, " ").trim().slice(0, 40);
}

function initial(name) {
  return Array.from(name.trim())[0]?.toUpperCase() || "?";
}

function colorFor(id) {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

function readRecentPlans() {
  try {
    const recent = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(recent) ? recent.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function rememberPlan(id, title) {
  const recent = readRecentPlans().filter((item) => item.id !== id);
  localStorage.setItem(RECENT_KEY, JSON.stringify([{ id, title }, ...recent].slice(0, 6)));
}

function buildShareUrl() {
  const url = new URL(window.location.href);
  url.search = `?plan=${encodeURIComponent(planId)}`;
  url.hash = "";
  return url.toString();
}

function getDateRange() {
  if (checkPlanDates(state.startDate, state.endDate, 1)) return [];
  const end = parseDateKey(state.endDate);
  const dates = [];
  for (const cursor = parseDateKey(state.startDate); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    dates.push(toDateKey(cursor));
  }
  return dates;
}

function groupByMonth(dates) {
  const groups = [];
  dates.forEach((dateKey) => {
    const monthKey = dateKey.slice(0, 7);
    const current = groups[groups.length - 1];
    if (!current || current.key !== monthKey) groups.push({ key: monthKey, days: [dateKey] });
    else current.days.push(dateKey);
  });
  return groups;
}

function formatLongDate(dateKey) {
  return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long", year: "numeric" }).format(
    parseDateKey(dateKey),
  );
}

function formatRange(startKey, endKey) {
  const format = new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short" });
  return format.formatRange(parseDateKey(startKey), parseDateKey(endKey));
}

function isWeekend(date) {
  return date.getDay() === 0 || date.getDay() === 6;
}

function heatLevel(ratio) {
  if (ratio <= 0) return "empty";
  if (ratio < 0.34) return "low";
  if (ratio < 0.67) return "mid";
  if (ratio < 0.98) return "high";
  return "full";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

// ---------------------------------------------------------------------------
// Events

els.createForm.addEventListener("submit", createPlan);
els.addPersonRow.addEventListener("click", () => addPersonRow({ focus: true }));

els.createOthers.addEventListener("click", (event) => {
  const remove = event.target.closest("[data-remove-row]");
  if (!remove) return;
  remove.closest(".person-row").remove();
  if (!els.createOthers.children.length) addPersonRow();
});

// Enter in a name jumps to the next row (or adds one) instead of submitting.
els.createOthers.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || !event.target.matches("input")) return;
  event.preventDefault();
  const next = event.target.closest(".person-row").nextElementSibling?.querySelector("input");
  if (next) next.focus();
  else if (event.target.value.trim()) addPersonRow({ focus: true });
});

els.createMe.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  els.createOthers.querySelector("input")?.focus();
});

els.notInList.addEventListener("click", () => showJoinForm());
els.joinForm.addEventListener("submit", joinPlan);

document.querySelectorAll(".lang-toggle, .lang-toggle-inline").forEach((button) => {
  button.addEventListener("click", switchLanguage);
});

// Someone who isn't the creator gets a message instead of editing the title or dates.
function guardPlanField(event) {
  if (canEditPlan()) return;
  event.preventDefault();
  event.stopPropagation();
  showToast(t("lock.message", getCreator().name));
}
for (const wrapper of [els.title.parentElement, els.length.closest(".date-controls")]) {
  wrapper.addEventListener("click", guardPlanField, true);
}

// A name marked as repeated stops being marked as soon as it's edited.
for (const form of [els.createForm, els.joinForm]) {
  form.addEventListener("input", (event) => {
    if (event.target.matches("#create-me, #create-others input, #join-name")) event.target.removeAttribute("aria-invalid");
  });
}

els.title.addEventListener("input", () => {
  state.title = els.title.value.trimStart();
  queuePlanSave();
});

// Live as the fields change; a problem only goes away while typing, so it doesn't
// flash up halfway through a number.
for (const input of [els.createStart, els.createEnd, els.createLength]) {
  input.addEventListener("change", () => showCreateDatesProblem(checkCreateDates()));
}
els.createLength.addEventListener("input", () => {
  if (!els.createDatesError.hidden && !checkCreateDates()) showCreateDatesProblem(null);
});

// In a plan the changes save straight away, so an invalid one is undone instead.
for (const input of [els.start, els.end]) {
  input.addEventListener("change", () => {
    const nextStart = els.start.value;
    const nextEnd = els.end.value;
    const problem = checkPlanDates(nextStart, nextEnd, state.tripLength);
    if (problem) {
      showToast(problem.message);
      els.start.value = state.startDate;
      els.end.value = state.endDate;
      return;
    }
    state.startDate = nextStart;
    state.endDate = nextEnd;
    input.blur();
    render();
    queuePlanSave();
  });
}

els.length.addEventListener("change", () => {
  const nextLength = Number(els.length.value);
  const problem = checkPlanDates(state.startDate, state.endDate, nextLength);
  if (problem) {
    showToast(problem.message);
    els.length.value = state.tripLength;
    return;
  }
  state.tripLength = nextLength;
  els.length.blur();
  render();
  queuePlanSave();
});

els.userGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".user-choice");
  if (button) selectPerson(button.dataset.personId);
});

els.changeUser.addEventListener("click", () => selectPerson(null));

els.paintModes.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-mode]");
  if (!button) return;
  state.paintMode = button.dataset.mode;
  renderModes();
});

// Quick marking: every unmarked day as "can go" (a "can't" already marked is kept),
// or a whole calendar row with the current mode.
els.fillUnmarked.addEventListener("click", () => {
  const count = paintDays(getUnmarkedDays(), "yes");
  if (count) showToast(t("toast.filled", count));
});

els.calendar.addEventListener("click", (event) => {
  const week = event.target.closest(".week-fill");
  if (week) paintDays(daysBetween(week.dataset.from, week.dataset.to));
});

els.calendar.addEventListener("pointerdown", (event) => {
  const day = event.target.closest(".day-cell");
  if (!day) return;
  if (event.pointerType === "mouse") dragFrom = day.dataset.date;
  paintDays([day.dataset.date]);
});

// Dragging with the mouse paints every day between the last one and the one under
// the pointer, so a fast drag does not skip days. Touch keeps scrolling the page.
els.calendar.addEventListener("pointermove", (event) => {
  if (!dragFrom) return;
  const day = document.elementFromPoint(event.clientX, event.clientY)?.closest(".day-cell");
  if (!day || day.dataset.date === dragFrom) return;
  paintDays(daysBetween(dragFrom, day.dataset.date));
  dragFrom = day.dataset.date;
});

window.addEventListener("pointerup", () => {
  dragFrom = null;
});

els.shareLink.addEventListener("click", () => {
  const url = buildShareUrl();
  els.sharePanel.hidden = false;
  els.shareUrl.value = url;
  copyText(url);
});

els.copyShareUrl.addEventListener("click", () => copyText(els.shareUrl.value || buildShareUrl()));
els.exportJson.addEventListener("click", exportState);

start();
