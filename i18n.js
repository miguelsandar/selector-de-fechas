// Spanish and English UI. Static text in index.html carries data-i18n* attributes;
// everything rendered from JavaScript goes through t().

const LANG_KEY = "selector-de-fechas:lang";
const SPANISH_LIKE = ["es", "gl", "ca", "eu"];

const messages = {
  es: {
    "lang.switch": "Switch to English",
    "lang.other": "EN",

    "landing.title": "¿Cuándo nos vamos?",
    "landing.lead":
      "Crea un plan con tu grupo, comparte el enlace y que cada uno marque los días que puede. La app encuentra las fechas en las que encaja más gente.",
    "landing.demo": "Ver una demo",
    "landing.step1.title": "Crea",
    "landing.step1.text": "Nombre del plan, fechas posibles y quién viene.",
    "landing.step2.title": "Comparte",
    "landing.step2.text": "Mandas el enlace y cada uno elige su nombre.",
    "landing.step3.title": "Decidid",
    "landing.step3.text": "Cada uno marca sus días y salen las mejores fechas.",
    "create.heading": "Nuevo plan",
    "create.title": "Nombre del plan",
    "create.titlePlaceholder": "Ej.: Escapada a la playa",
    "create.from": "Desde",
    "create.to": "Hasta",
    "create.length": "Días de viaje",
    "create.people": "Quién viene",
    "create.me": "Tu nombre",
    "create.others": "El resto del grupo",
    "create.personPlaceholder": "Nombre",
    "create.addPerson": "Añadir persona",
    "create.removePerson": "Quitar",
    "create.hint": "Después compartes el enlace y cada uno elige su nombre de la lista.",
    "create.submit": "Crear plan",
    "recent.heading": "Tus planes",

    "plan.titleLabel": "Nombre del plan",
    "plan.share": "Compartir",
    "plan.export": "Exportar",
    "plan.new": "Nuevo plan",
    "plan.untitled": "Plan sin nombre",
    "share.label": "Enlace del plan",
    "share.copy": "Copiar enlace",

    "identity.title": "¿Quién eres?",
    "identity.text":
      "Toca tu nombre para marcar tus días. El resto del grupo solo ve cuánta gente puede cada día, no quién.",
    "identity.empty": "Todavía no hay nadie en este plan.",
    "identity.notInList": "No estoy en la lista",
    "identity.joinPlaceholder": "Tu nombre",
    "identity.join": "Añadirme",

    "mark.as": "Marcas como",
    "mark.change": "Cambiar",
    "mark.none": "Sin seleccionar",
    "mark.label": "Qué marcar",
    "mode.yes": "Puedo",
    "mode.no": "No puedo",
    "mode.clear": "Borrar",
    "fill.yes": "Puedo todos los días sin marcar",
    "fill.hint": "Solo rellena los días que aún no has marcado. Después toca los que no puedas.",
    "week.fill": (range) => `Marcar la semana ${range}`,

    "dates.heading": "Fechas",
    "calendar.heading": "Calendario",
    "calendar.invalid": "Elige un rango de fechas válido",
    "legend.label": "Cuánta gente puede",
    "legend.few": "Poca",
    "legend.some": "Media",
    "legend.most": "Alta",
    "legend.best": "Mejor opción",
    "best.heading": "Mejores fechas",
    "best.empty": "Aún faltan marcas para comparar fechas.",
    "stats.heading": "Estado",
    "stats.people": "personas",
    "stats.marked": "días con datos",
    "stats.bestDay": "máximo en un día",
    "stats.responses": "respuestas",

    people: (n) => `${n} ${n === 1 ? "persona" : "personas"}`,
    "summary.best": ({ people, range, count }) => `${people} · mejor opción: ${range}, pueden ir ${count}`,
    "summary.none": ({ people, percent }) => `${people} · ${percent} % del calendario tiene datos`,
    "day.title": ({ date, yes, no }) => `${date} · ${yes} pueden · ${no} no pueden`,
    "window.canGo": ({ count, total }) => `${count} de ${total} pueden todo el viaje`,
    "window.blocked": (count) => (count === 1 ? "1 no puede algún día" : `${count} no pueden algún día`),
    "window.pending": (count) => (count === 1 ? "1 sin marcar todos los días" : `${count} sin marcar todos los días`),
    "window.everyone": "Puede todo el grupo",

    "notice.loading": "Cargando el plan…",
    "notice.missing": "No encontramos ese plan. Comprueba el enlace o crea uno nuevo.",
    "notice.error": "No se pudo conectar con la base de datos. Prueba a recargar la página.",
    "notice.demo": "Plan de demostración con un grupo inventado: puedes marcar días, pero no se guarda nada.",
    "notice.local": "Modo local: los planes se guardan solo en este navegador.",

    "toast.pickFirst": "Elige quién eres antes de marcar.",
    "lock.message": (name) => `Solo ${name} puede cambiar el nombre y las fechas del plan. Si hay que moverlo, díselo.`,
    "lock.pill": (name) => `Lo cambia ${name}`,
    "names.duplicate": (name) =>
      `Hay dos personas que se llaman ${name}. Cambia uno de los nombres para distinguirlas.`,
    "names.taken": (name) =>
      `Ya hay alguien llamado ${name} en el plan. Si eres tú, tócalo en la lista; si no, añade una inicial o un mote.`,
    "toast.filled": (count) => (count === 1 ? "1 día marcado como «Puedo»." : `${count} días marcados como «Puedo».`),
    "toast.saveMarkFailed": "No se pudo guardar tu marca.",
    "toast.savePlanFailed": "No se pudieron guardar los cambios del plan.",
    "toast.createFailed": "No se pudo crear el plan.",
    "toast.needName": "Escribe tu nombre.",
    "toast.needTitle": "Ponle un nombre al plan.",
    "toast.tooMany": (max) => `Como mucho ${max} personas por plan.`,
    "toast.planFull": (max) => `Este plan ya tiene ${max} personas.`,
    "toast.joinFailed": "No se pudo añadir tu nombre.",
    "toast.markingAs": (name) => `Marcando como ${name}.`,
    "toast.copied": "Enlace copiado.",
    "toast.copiedLocal": "Copiado (en modo local solo funciona en este navegador).",
    "toast.copyReady": "Enlace listo para copiar.",
    "range.missing": "Elige las dos fechas.",
    "range.order": "La fecha «Hasta» no puede ser anterior a «Desde».",
    "range.tooLong": "El rango no puede pasar de un año.",
    "range.length": (max) => `El viaje tiene que durar entre 1 y ${max} días.`,
    "range.tooShort": ({ days, length }) =>
      `Entre esas fechas ${days === 1 ? "hay 1 día" : `hay ${days} días`} y el viaje dura ${length}. ` +
      "Amplía las fechas o acorta el viaje.",

    "picker.dialog": "Elegir fecha",
    "picker.empty": "Elegir fecha",
    "picker.prev": "Mes anterior",
    "picker.next": "Mes siguiente",

    "demo.title": (year) => `Escapada verano ${year}`,
  },

  en: {
    "lang.switch": "Cambiar a español",
    "lang.other": "ES",

    "landing.title": "When are we going?",
    "landing.lead":
      "Create a plan for your group, share the link and let everyone mark the days they can make it. The app finds the dates that work for the most people.",
    "landing.demo": "See a demo",
    "landing.step1.title": "Create",
    "landing.step1.text": "Name the plan, the possible dates and who's coming.",
    "landing.step2.title": "Share",
    "landing.step2.text": "Send the link and everyone picks their name.",
    "landing.step3.title": "Decide",
    "landing.step3.text": "Everyone marks their days and the best dates show up.",
    "create.heading": "New plan",
    "create.title": "Plan name",
    "create.titlePlaceholder": "e.g. Beach getaway",
    "create.from": "From",
    "create.to": "To",
    "create.length": "Trip length (days)",
    "create.people": "Who's coming",
    "create.me": "Your name",
    "create.others": "The rest of the group",
    "create.personPlaceholder": "Name",
    "create.addPerson": "Add person",
    "create.removePerson": "Remove",
    "create.hint": "Then share the link and everyone picks their name from the list.",
    "create.submit": "Create plan",
    "recent.heading": "Your plans",

    "plan.titleLabel": "Plan name",
    "plan.share": "Share",
    "plan.export": "Export",
    "plan.new": "New plan",
    "plan.untitled": "Untitled plan",
    "share.label": "Plan link",
    "share.copy": "Copy link",

    "identity.title": "Who are you?",
    "identity.text":
      "Tap your name to mark your days. The rest of the group only sees how many people can make each day, not who.",
    "identity.empty": "Nobody in this plan yet.",
    "identity.notInList": "I'm not on the list",
    "identity.joinPlaceholder": "Your name",
    "identity.join": "Add me",

    "mark.as": "Marking as",
    "mark.change": "Change",
    "mark.none": "Not selected",
    "mark.label": "What to mark",
    "mode.yes": "Can go",
    "mode.no": "Can't",
    "mode.clear": "Clear",
    "fill.yes": "Can go on every unmarked day",
    "fill.hint": "Only fills the days you haven't marked yet. Then tap the ones you can't make.",
    "week.fill": (range) => `Mark the week ${range}`,

    "dates.heading": "Dates",
    "calendar.heading": "Calendar",
    "calendar.invalid": "Pick a valid date range",
    "legend.label": "How many can make it",
    "legend.few": "Low",
    "legend.some": "Medium",
    "legend.most": "High",
    "legend.best": "Best option",
    "best.heading": "Best dates",
    "best.empty": "Not enough answers yet to compare dates.",
    "stats.heading": "Progress",
    "stats.people": "people",
    "stats.marked": "days with answers",
    "stats.bestDay": "most in one day",
    "stats.responses": "answers",

    people: (n) => `${n} ${n === 1 ? "person" : "people"}`,
    "summary.best": ({ people, range, count }) => `${people} · best option: ${range}, ${count} can go`,
    "summary.none": ({ people, percent }) => `${people} · ${percent}% of the calendar has answers`,
    "day.title": ({ date, yes, no }) => `${date} · ${yes} can · ${no} can't`,
    "window.canGo": ({ count, total }) => `${count} of ${total} can make the whole trip`,
    "window.blocked": (count) => (count === 1 ? "1 can't make some day" : `${count} can't make some day`),
    "window.pending": (count) => (count === 1 ? "1 hasn't marked every day" : `${count} haven't marked every day`),
    "window.everyone": "The whole group can go",

    "notice.loading": "Loading plan…",
    "notice.missing": "We couldn't find that plan. Check the link or create a new one.",
    "notice.error": "Couldn't reach the database. Try reloading the page.",
    "notice.demo": "Demo plan with a made-up group: you can mark days, but nothing is saved.",
    "notice.local": "Local mode: plans are only saved in this browser.",

    "toast.pickFirst": "Pick who you are before marking.",
    "lock.message": (name) => `Only ${name} can change the plan's name and dates. If it needs to move, let them know.`,
    "lock.pill": (name) => `${name} edits this`,
    "names.duplicate": (name) => `Two people are called ${name}. Change one of the names to tell them apart.`,
    "names.taken": (name) =>
      `Someone called ${name} is already in the plan. If that's you, tap it in the list; if not, add an initial or a nickname.`,
    "toast.filled": (count) => (count === 1 ? "Marked 1 day as “Can go”." : `Marked ${count} days as “Can go”.`),
    "toast.saveMarkFailed": "Couldn't save your mark.",
    "toast.savePlanFailed": "Couldn't save the plan changes.",
    "toast.createFailed": "Couldn't create the plan.",
    "toast.needName": "Enter your name.",
    "toast.needTitle": "Give the plan a name.",
    "toast.tooMany": (max) => `At most ${max} people per plan.`,
    "toast.planFull": (max) => `This plan already has ${max} people.`,
    "toast.joinFailed": "Couldn't add your name.",
    "toast.markingAs": (name) => `Marking as ${name}.`,
    "toast.copied": "Link copied.",
    "toast.copiedLocal": "Copied (in local mode it only works in this browser).",
    "toast.copyReady": "Link ready to copy.",
    "range.missing": "Pick both dates.",
    "range.order": "“To” can't be before “From”.",
    "range.tooLong": "The range can't be longer than a year.",
    "range.length": (max) => `The trip has to last between 1 and ${max} days.`,
    "range.tooShort": ({ days, length }) =>
      `Those dates cover ${days === 1 ? "1 day" : `${days} days`}, but the trip lasts ${length}. ` +
      "Widen the dates or shorten the trip.",

    "picker.dialog": "Choose a date",
    "picker.empty": "Choose a date",
    "picker.prev": "Previous month",
    "picker.next": "Next month",

    "demo.title": (year) => `Summer getaway ${year}`,
  },
};

export let lang = detectLanguage();

export function t(key, value) {
  const entry = messages[lang][key] ?? messages.es[key];
  if (entry === undefined) {
    console.warn(`Missing translation: ${key}`);
    return key;
  }
  return typeof entry === "function" ? entry(value) : entry;
}

export function toggleLanguage() {
  lang = lang === "es" ? "en" : "es";
  localStorage.setItem(LANG_KEY, lang);
  applyStaticText();
  return lang;
}

export function locale() {
  return lang === "es" ? "es-ES" : "en-GB";
}

// Fills every element marked with data-i18n (text), data-i18n-placeholder,
// data-i18n-title and data-i18n-label (aria-label).
export function applyStaticText(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  root.querySelectorAll("[data-i18n-label]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nLabel));
  });
}

function detectLanguage() {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === "es" || saved === "en") return saved;
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language || "es"];
  return preferred.some((code) => SPANISH_LIKE.includes(code.slice(0, 2).toLowerCase())) ? "es" : "en";
}
