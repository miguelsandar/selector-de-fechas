// Date helpers shared by the app and the date picker. Dates travel as local
// "YYYY-MM-DD" keys, which also sort correctly as plain strings.

import { locale } from "./i18n.js";

export function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toDateKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(dateKey, amount) {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + amount);
  return toDateKey(date);
}

// Days from start to end, both included. Rounded because a range that crosses a
// daylight-saving change is an hour shorter or longer than whole days.
export function countDays(startKey, endKey) {
  return Math.round((parseDateKey(endKey) - parseDateKey(startKey)) / 86400000) + 1;
}

// 0 for Monday … 6 for Sunday.
export function mondayOffset(date) {
  return (date.getDay() + 6) % 7;
}

// Monday-first initials in the UI language: L M X J V S D / M T W T F S S.
export function weekdayLabels() {
  const format = new Intl.DateTimeFormat(locale(), { weekday: "narrow" });
  return Array.from({ length: 7 }, (_, index) => format.format(new Date(2024, 0, 1 + index)).toUpperCase());
}
