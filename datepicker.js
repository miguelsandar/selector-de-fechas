// Date picker in the app's own style, replacing the browser's native calendar.
//
// The original <input type="date"> stays in the form, hidden, and keeps holding the
// value as "YYYY-MM-DD": the app still reads and writes input.value and listens for
// "change" on it. Next to it goes a button that shows the date and opens a month grid.
//
// Pickers come in start/end pairs. The grid shades the days between the two dates,
// and the end picker does not let you pick a day before the start.

import { t, locale } from "./i18n.js";
import { addDays, mondayOffset, parseDateKey, toDateKey, weekdayLabels } from "./dates.js";

const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
const pickers = [];
let popover = null;
let current = null; // the picker whose popover is open

export function attachDatePicker(input, { role, partner }) {
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "date-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");
  trigger.innerHTML = `
    <span class="date-trigger-text"></span>
    <svg class="icon" aria-hidden="true"><use href="#icon-calendar"></use></svg>`;
  // The button goes first so that clicking the label's text opens the picker.
  input.before(trigger);
  input.classList.add("date-native");
  input.tabIndex = -1;
  input.setAttribute("aria-hidden", "true");

  const picker = { input, trigger, role, partner, view: null, focusKey: null };
  picker.refresh = () => refreshTrigger(picker);

  // Keep the button in step whenever the app sets input.value.
  Object.defineProperty(input, "value", {
    configurable: true,
    get() {
      return nativeValue.get.call(this);
    },
    set(value) {
      nativeValue.set.call(this, value);
      picker.refresh();
    },
  });

  trigger.addEventListener("click", () => (current === picker ? close() : open(picker)));
  pickers.push(picker);
  picker.refresh();
  return trigger;
}

// Re-renders every picker in the current language.
export function refreshDatePickers() {
  pickers.forEach((picker) => picker.refresh());
  if (current) renderPopover();
}

function refreshTrigger(picker) {
  const { input, trigger } = picker;
  const value = input.value;
  const label = input.closest("label")?.querySelector("[data-i18n]")?.textContent || "";
  const shortText = value
    ? new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric" }).format(parseDateKey(value))
    : t("picker.empty");
  const longText = value ? formatFullDate(value) : t("picker.empty");
  trigger.querySelector(".date-trigger-text").textContent = shortText;
  trigger.setAttribute("aria-label", `${label}: ${longText}`);
}

// ---------------------------------------------------------------------------
// Opening and closing

function open(picker) {
  ensurePopover();
  if (current) close({ returnFocus: false });
  current = picker;
  // An end date before the start would open on a month where every day is disabled:
  // start from the start date instead.
  const value = picker.input.value;
  const min = picker.role === "end" ? picker.partner.value : "";
  const start = (value && !(min && value < min) ? value : min) || value || toDateKey(new Date());
  picker.focusKey = start;
  picker.view = start.slice(0, 7);
  picker.trigger.setAttribute("aria-expanded", "true");
  popover.hidden = false;
  renderPopover();
  position();
  focusDay();
}

function close({ returnFocus = true } = {}) {
  if (!current) return;
  const { trigger } = current;
  current = null;
  popover.hidden = true;
  trigger.setAttribute("aria-expanded", "false");
  if (returnFocus) trigger.focus();
}

function choose(dateKey) {
  const picker = current;
  if (!picker || isDisabled(picker, dateKey)) return;
  close();
  picker.input.value = dateKey;
  picker.input.dispatchEvent(new Event("change", { bubbles: true }));
}

// ---------------------------------------------------------------------------
// Popover

function ensurePopover() {
  if (popover) return;
  popover = document.createElement("div");
  popover.className = "date-popover";
  popover.setAttribute("role", "dialog");
  popover.hidden = true;
  popover.innerHTML = `
    <div class="date-popover-head">
      <button class="icon-button" type="button" data-step="-1">
        <svg class="icon" aria-hidden="true"><use href="#icon-chevron-left"></use></svg>
      </button>
      <strong class="date-popover-title" aria-live="polite"></strong>
      <button class="icon-button" type="button" data-step="1">
        <svg class="icon" aria-hidden="true"><use href="#icon-chevron-right"></use></svg>
      </button>
    </div>
    <div class="date-popover-weekdays" aria-hidden="true"></div>
    <div class="date-popover-grid"></div>`;
  document.body.append(popover);

  popover.addEventListener("click", (event) => {
    const step = event.target.closest("[data-step]");
    if (step) {
      moveMonth(Number(step.dataset.step));
      return;
    }
    const day = event.target.closest("[data-date]");
    if (day) choose(day.dataset.date);
  });
  popover.addEventListener("keydown", onKeydown);

  // Close when focus or a click goes somewhere else on the page.
  popover.addEventListener("focusout", (event) => {
    const next = event.relatedTarget;
    if (next && !popover.contains(next) && next !== current?.trigger) close({ returnFocus: false });
  });
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (current && !popover.contains(event.target) && !current.trigger.contains(event.target)) {
        close({ returnFocus: false });
      }
    },
    true,
  );
  window.addEventListener("resize", () => current && position());
}

function renderPopover() {
  const picker = current;
  const [year, month] = picker.view.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const selected = picker.input.value;
  const other = picker.partner.value;
  const [rangeFrom, rangeTo] = picker.role === "start" ? [selected, other] : [other, selected];
  const hasRange = rangeFrom && rangeTo && rangeFrom < rangeTo;
  const today = toDateKey(new Date());

  const fieldLabel = picker.input.closest("label")?.querySelector("[data-i18n]")?.textContent || "";
  popover.setAttribute("aria-label", `${t("picker.dialog")}: ${fieldLabel}`);
  const [prev, next] = popover.querySelectorAll("[data-step]");
  prev.setAttribute("aria-label", t("picker.prev"));
  prev.title = t("picker.prev");
  next.setAttribute("aria-label", t("picker.next"));
  next.title = t("picker.next");

  const title = new Intl.DateTimeFormat(locale(), { month: "long", year: "numeric" }).format(first);
  popover.querySelector(".date-popover-title").textContent = title;
  popover.querySelector(".date-popover-weekdays").innerHTML = weekdayLabels()
    .map((day) => `<span>${day}</span>`)
    .join("");

  const cells = Array.from({ length: mondayOffset(first) }, () => `<span></span>`);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = toDateKey(new Date(year, month - 1, day));
    const classes = ["date-day"];
    if (key === selected) classes.push("is-selected");
    else if (key === other) classes.push("is-other");
    else if (hasRange && key > rangeFrom && key < rangeTo) classes.push("in-range");
    if (key === today) classes.push("is-today");
    const disabled = isDisabled(picker, key);
    cells.push(`
      <button class="${classes.join(" ")}" type="button" data-date="${key}"
        tabindex="${key === picker.focusKey ? 0 : -1}"
        aria-label="${formatFullDate(key)}"
        aria-pressed="${key === selected}"
        ${key === today ? 'aria-current="date"' : ""}
        ${disabled ? 'aria-disabled="true"' : ""}>${day}</button>`);
  }
  popover.querySelector(".date-popover-grid").innerHTML = cells.join("");
}

// Below the button, or above it when there is no room below; always inside the screen.
function position() {
  const rect = current.trigger.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const width = popover.offsetWidth;
  const height = popover.offsetHeight;
  const left = Math.min(Math.max(rect.left, 8), viewportWidth - width - 8);
  const fitsBelow = rect.bottom + 8 + height <= window.innerHeight - 8;
  const fitsAbove = rect.top - 8 - height >= 8;
  const top = !fitsBelow && fitsAbove ? rect.top - 8 - height : rect.bottom + 8;
  popover.style.left = `${left + window.scrollX}px`;
  popover.style.top = `${top + window.scrollY}px`;
}

function focusDay() {
  popover.querySelector(`[data-date="${current.focusKey}"]`)?.focus();
}

// The arrows change the month but leave the focus on the arrow, so it can be clicked again.
function moveMonth(step) {
  const [year, month] = current.view.split("-").map(Number);
  const target = new Date(year, month - 1 + step, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const day = Math.min(Number(current.focusKey.slice(8)), lastDay);
  current.view = toDateKey(target).slice(0, 7);
  current.focusKey = toDateKey(new Date(target.getFullYear(), target.getMonth(), day));
  renderPopover();
}

const KEY_STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

function onKeydown(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    close();
    return;
  }
  if (!event.target.closest("[data-date]")) return;

  let next = null;
  if (event.key in KEY_STEPS) next = addDays(current.focusKey, KEY_STEPS[event.key]);
  else if (event.key === "Home") next = addDays(current.focusKey, -mondayOffset(parseDateKey(current.focusKey)));
  else if (event.key === "End") next = addDays(current.focusKey, 6 - mondayOffset(parseDateKey(current.focusKey)));
  else if (event.key === "PageUp" || event.key === "PageDown") {
    moveMonth(event.key === "PageUp" ? -1 : 1);
    event.preventDefault();
    focusDay();
    return;
  }
  if (!next) return;
  event.preventDefault();
  current.focusKey = next;
  current.view = next.slice(0, 7);
  renderPopover();
  focusDay();
}

function isDisabled(picker, dateKey) {
  return picker.role === "end" && Boolean(picker.partner.value) && dateKey < picker.partner.value;
}

function formatFullDate(dateKey) {
  return new Intl.DateTimeFormat(locale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    parseDateKey(dateKey),
  );
}
