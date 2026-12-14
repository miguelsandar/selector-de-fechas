// Data layer. Every backend exposes the same interface:
//
//   kind                                   "firestore" | "local" | "demo"
//   createPlan(plan, names) -> { planId, personIds }   (personIds in the order of names;
//       the first name is the creator, saved as plan.creatorId)
//   watchPlan(planId, onData, onError) -> unsubscribe
//       onData({ plan, people: [{ id, name, days }] }); plan is null if missing
//   updatePlan(planId, fields)
//   addPerson(planId, name) -> personId
//   setDays(planId, personId, changes)   changes: { [dateKey]: "yes" | "no" | "clear" }, one write
//
// Firestore layout:
//   plans/{planId}                 { title, startDate, endDate, tripLength, createdAt, updatedAt }
//   plans/{planId}/people/{id}     { name, days: { "2026-07-01": "yes" | "no" }, createdAt, updatedAt }

import { firebaseConfig } from "./firebase-config.js";

const FIREBASE_VERSION = "13.5.0";
const FIREBASE_CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
const LOCAL_PREFIX = "selector-de-fechas:plan:";

export const DEMO_PLAN_ID = "demo";

export async function openBackend() {
  if (!firebaseConfig) return createMemoryBackend("local", localStoragePersistence());
  try {
    return await createFirestoreBackend(firebaseConfig);
  } catch (error) {
    console.error("Firestore unavailable, falling back to localStorage", error);
    return createMemoryBackend("local", localStoragePersistence());
  }
}

// makeTitle(year) gives the demo plan's title in the UI language.
export function createDemoBackend(makeTitle) {
  const records = new Map([[DEMO_PLAN_ID, buildDemoRecord(makeTitle)]]);
  return createMemoryBackend("demo", {
    read: (planId) => structuredClone(records.get(planId) || null),
    write: (planId, record) => records.set(planId, structuredClone(record)),
    subscribe: () => () => {},
  });
}

export function makeId(length = 10) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export function slugify(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function makePlanId(title) {
  const slug = slugify(title).slice(0, 24).replace(/-$/, "");
  return slug ? `${slug}-${makeId(6)}` : makeId(10);
}

// ---------------------------------------------------------------------------
// Firestore

async function createFirestoreBackend(config) {
  const [{ initializeApp }, fs] = await Promise.all([
    import(`${FIREBASE_CDN}/firebase-app.js`),
    import(`${FIREBASE_CDN}/firebase-firestore.js`),
  ]);
  const db = fs.getFirestore(initializeApp(config));
  const planRef = (planId) => fs.doc(db, "plans", planId);
  const peopleRef = (planId) => fs.collection(db, "plans", planId, "people");

  return {
    kind: "firestore",

    async createPlan(plan, names) {
      const planId = makePlanId(plan.title);
      const personIds = names.map(() => makeId());
      const batch = fs.writeBatch(db);
      batch.set(planRef(planId), {
        ...plan,
        creatorId: personIds[0],
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
      });
      names.forEach((name, index) => {
        batch.set(fs.doc(peopleRef(planId), personIds[index]), {
          name,
          days: {},
          createdAt: fs.serverTimestamp(),
          updatedAt: fs.serverTimestamp(),
        });
      });
      await batch.commit();
      return { planId, personIds };
    },

    watchPlan(planId, onData, onError) {
      let plan;
      let people;
      const emit = () => {
        if (plan !== undefined && people !== undefined) onData({ plan, people });
      };

      const stopPlan = fs.onSnapshot(
        planRef(planId),
        (snapshot) => {
          plan = snapshot.exists() ? pickPlan(snapshot.data()) : null;
          emit();
        },
        onError,
      );
      const stopPeople = fs.onSnapshot(
        peopleRef(planId),
        (snapshot) => {
          people = snapshot.docs.map((doc) => {
            const data = doc.data();
            return { id: doc.id, name: data.name, days: data.days || {} };
          });
          emit();
        },
        onError,
      );

      return () => {
        stopPlan();
        stopPeople();
      };
    },

    async updatePlan(planId, fields) {
      await fs.updateDoc(planRef(planId), { ...fields, updatedAt: fs.serverTimestamp() });
    },

    async addPerson(planId, name) {
      const personId = makeId();
      await fs.setDoc(fs.doc(peopleRef(planId), personId), {
        name,
        days: {},
        createdAt: fs.serverTimestamp(),
        updatedAt: fs.serverTimestamp(),
      });
      return personId;
    },

    async setDays(planId, personId, changes) {
      const days = Object.fromEntries(
        Object.entries(changes).map(([dateKey, status]) => [dateKey, status === "clear" ? fs.deleteField() : status]),
      );
      await fs.setDoc(fs.doc(peopleRef(planId), personId), { days, updatedAt: fs.serverTimestamp() }, { merge: true });
    },
  };
}

function pickPlan(data) {
  return {
    title: data.title,
    startDate: data.startDate,
    endDate: data.endDate,
    tripLength: data.tripLength,
    creatorId: data.creatorId || null, // missing in plans made before it existed
  };
}

// ---------------------------------------------------------------------------
// In-memory backend, persisted to localStorage ("local") or nowhere ("demo").

function createMemoryBackend(kind, persistence) {
  const listeners = new Map();

  const notify = (planId) => {
    const record = persistence.read(planId);
    (listeners.get(planId) || []).forEach((listener) => listener(toSnapshot(record)));
  };

  const mutate = (planId, change) => {
    const record = persistence.read(planId);
    if (!record) throw new Error(`Plan ${planId} not found`);
    change(record);
    persistence.write(planId, record);
    notify(planId);
  };

  return {
    kind,

    async createPlan(plan, names) {
      const planId = makePlanId(plan.title);
      const people = names.map((name) => ({ id: makeId(), name, days: {} }));
      persistence.write(planId, { plan: { ...plan, creatorId: people[0].id }, people });
      return { planId, personIds: people.map((person) => person.id) };
    },

    watchPlan(planId, onData) {
      const listener = (snapshot) => onData(snapshot);
      listeners.set(planId, [...(listeners.get(planId) || []), listener]);
      const stopExternal = persistence.subscribe(planId, () => notify(planId));
      queueMicrotask(() => listener(toSnapshot(persistence.read(planId))));

      return () => {
        stopExternal();
        listeners.set(
          planId,
          (listeners.get(planId) || []).filter((item) => item !== listener),
        );
      };
    },

    async updatePlan(planId, fields) {
      mutate(planId, (record) => Object.assign(record.plan, fields));
    },

    async addPerson(planId, name) {
      const personId = makeId();
      mutate(planId, (record) => record.people.push({ id: personId, name, days: {} }));
      return personId;
    },

    async setDays(planId, personId, changes) {
      mutate(planId, (record) => {
        const person = record.people.find((item) => item.id === personId);
        if (!person) return;
        for (const [dateKey, status] of Object.entries(changes)) {
          if (status === "clear") delete person.days[dateKey];
          else person.days[dateKey] = status;
        }
      });
    },
  };
}

function toSnapshot(record) {
  if (!record) return { plan: null, people: [] };
  return structuredClone({ plan: record.plan, people: record.people });
}

function localStoragePersistence() {
  return {
    read(planId) {
      try {
        const saved = localStorage.getItem(LOCAL_PREFIX + planId);
        return saved ? JSON.parse(saved) : null;
      } catch (error) {
        console.warn("Could not read local plan", error);
        return null;
      }
    },
    write(planId, record) {
      localStorage.setItem(LOCAL_PREFIX + planId, JSON.stringify(record));
    },
    subscribe(planId, onChange) {
      // Keeps several tabs of the same browser in sync.
      const handler = (event) => {
        if (event.key === LOCAL_PREFIX + planId) onChange();
      };
      window.addEventListener("storage", handler);
      return () => window.removeEventListener("storage", handler);
    },
  };
}

// ---------------------------------------------------------------------------
// Demo plan: fictional group, next summer, realistic-looking availability.

const DEMO_NAMES = ["Ana", "Bruno", "Carla", "Dani", "Elena", "Fran", "Gael", "Irene", "Jorge"];

function buildDemoRecord(makeTitle) {
  const today = new Date();
  const year = today.getMonth() >= 7 ? today.getFullYear() + 1 : today.getFullYear();
  const start = new Date(year, 6, 1);
  const end = new Date(year, 7, 31);
  const random = seededRandom(year);

  // A few "busy" blocks per person, plus a shared sweet spot most people keep free.
  const sweetSpot = 18 + Math.floor(random() * 10); // day index in July/August
  const people = DEMO_NAMES.map((name) => {
    const days = {};
    const busyBlocks = Array.from({ length: 3 + Math.floor(random() * 2) }, () => ({
      from: Math.floor(random() * 58),
      length: 5 + Math.floor(random() * 10),
    }));
    const answers = 0.55 + random() * 0.4; // share of days this person bothered to mark

    for (let index = 0, cursor = new Date(start); cursor <= end; index += 1) {
      const isBusy = busyBlocks.some((block) => index >= block.from && index < block.from + block.length);
      const nearSweetSpot = Math.abs(index - sweetSpot) <= 3;
      if (random() < answers || nearSweetSpot) {
        days[toDateKey(cursor)] = isBusy && !(nearSweetSpot && random() < 0.85) ? "no" : "yes";
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return { id: slugify(name), name, days };
  });

  return {
    plan: {
      title: makeTitle(year),
      startDate: toDateKey(start),
      endDate: toDateKey(end),
      tripLength: 4,
      creatorId: people[0].id,
    },
    people,
  };
}

function seededRandom(seed) {
  let value = seed % 2147483647;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function toDateKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
