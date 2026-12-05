import { mergeStorageChanges } from './backup-rules.js';
import { firebaseConfig, syncRooms, syncSchemaVersion } from './firebase-config.js';

const APP_URL = 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
const FS_URL = 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';

// Per-device UI/state keys stay in localStorage; they are not shared.
const localOnlyKeys = [
  'jobDismissed', 'jobNewIds', 'knownJobIds', 'jobMarketTab',
  'jobFilterSchemaVersion', 'jobAdvancedFiltersOpen', 'jobFilters'
];

const json = (raw, fallback) => {
  try {
    const value = JSON.parse(raw);
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

function seedLocalValues() {
  const values = {};
  for (const key of localOnlyKeys) {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw !== null && raw !== undefined) values[key] = raw;
    } catch { /* storage may be blocked */ }
  }
  return values;
}

function valuesFromDocs(room = {}, tracked = null) {
  const values = {};
  values.jobHidden = JSON.stringify(room.hidden || []);
  values.jobHiddenReasons = JSON.stringify(room.hiddenReasons || {});
  values.jobFavorites = JSON.stringify(room.favorites || []);
  values.jobStates = JSON.stringify(room.states || {});
  values.reviewedJobIds = JSON.stringify(room.reviewed || []);
  values.reviewedFingerprints = JSON.stringify(room.reviewedFingerprints || {});
  values.jobHiddenCompanies = JSON.stringify(room.hiddenCompanies || []);
  values.jobHiddenSources = JSON.stringify(room.hiddenSources || []);
  values.jobFiltersByMarket = JSON.stringify(room.filtersByMarket || {});
  if (tracked && typeof tracked === 'object') {
    values.trackedJobs = JSON.stringify(tracked.tracked || {});
    values.manualJobs = JSON.stringify(tracked.manual || []);
  }
  return values;
}

function roomDocFromValues(values, revision) {
  return {
    schema: syncSchemaVersion,
    revision,
    initialized: true,
    updatedAt: Date.now(),
    hidden: json(values.jobHidden, []),
    hiddenReasons: json(values.jobHiddenReasons, {}),
    favorites: json(values.jobFavorites, []),
    states: json(values.jobStates, {}),
    reviewed: json(values.reviewedJobIds, []),
    reviewedFingerprints: json(values.reviewedFingerprints, {}),
    hiddenCompanies: json(values.jobHiddenCompanies, []),
    hiddenSources: json(values.jobHiddenSources, []),
    filtersByMarket: json(values.jobFiltersByMarket, {})
  };
}

function trackedDocFromValues(values, revision) {
  return {
    revision,
    updatedAt: Date.now(),
    tracked: json(values.trackedJobs, {}),
    manual: json(values.manualJobs, [])
  };
}

async function readLegacyIndexedDb(dbName) {
  try {
    if (!globalThis.indexedDB) return {};
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => {
        try { request.result.createObjectStore('state'); } catch { /* exists */ }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const current = await new Promise((resolve, reject) => {
      const request = db.transaction('state', 'readonly').objectStore('state').get('current');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return (current && current.values) || {};
  } catch {
    return {};
  }
}

export async function createFirestoreStorage({ dbName = 'job-search-radar', profileId = 'munseong', initialize } = {}) {
  const roomId = syncRooms[profileId];
  if (!roomId) throw new Error(`공유 상태 roomId가 없습니다: ${profileId}`);

  const listeners = new Set();
  let values = seedLocalValues();
  let base = structuredClone(values);
  let revision = 0;
  let failure = null;
  let lastError = null;
  let pending = Promise.resolve();
  let queued = 0;
  let db;
  let fs;
  let roomRef;
  let trackedRef;
  let readOnlyReason = null;

  const api = {
    get readOnly() { return Boolean(failure || readOnlyReason); },
    get error() { return failure || readOnlyReason; },
    get lastError() { return lastError; },
    get pending() { return queued > 0; },
    get revision() { return revision; },
    getItem: (key) => (values[key] ?? null),
    setItem(key, value) {
      if (failure) return;
      values[key] = String(value);
      if (localOnlyKeys.includes(key)) {
        try { globalThis.localStorage?.setItem(key, values[key]); } catch { /* ignore */ }
      }
    },
    snapshot: () => structuredClone(values),
    discard() { values = structuredClone(base); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async flush() { await pending; if (failure) throw failure; },
    async refresh() { /* live snapshot keeps state current */ },
    async recoveries() { return []; },
    commit(mode = 'edit', options = {}) { return commit(mode, options); }
  };

  const notify = (kind) => { for (const fn of listeners) { try { fn(kind); } catch { /* ignore */ } } };

  async function reloadFromRemote() {
    const [roomSnap, trackedSnap] = await Promise.all([fs.getDoc(roomRef), fs.getDoc(trackedRef)]);
    if (!roomSnap.exists()) throw new Error('공유 상태 문서를 찾을 수 없습니다.');
    const remote = valuesFromDocs(roomSnap.data(), trackedSnap.exists() ? trackedSnap.data() : null);
    revision = Number(roomSnap.data().revision || 0);
    values = { ...values, ...remote };
    base = structuredClone(values);
    return remote;
  }

  async function writeRemote(mergedValues, nextRoomRevision, nextTrackedRevision) {
    await fs.runTransaction(db, async (tx) => {
      tx.set(roomRef, roomDocFromValues(mergedValues, nextRoomRevision));
      tx.set(trackedRef, trackedDocFromValues(mergedValues, nextTrackedRevision));
    });
  }

  function commit(mode = 'edit', options = {}) {
    if (failure || readOnlyReason) return Promise.reject(failure || readOnlyReason);
    const before = base;
    const after = structuredClone(values);
    if (JSON.stringify(before) === JSON.stringify(after)) return pending;
    base = after;
    queued += 1;
    const run = pending.then(async () => {
      if (failure) throw failure;
      const result = await fs.runTransaction(db, async (tx) => {
        const roomSnap = await tx.get(roomRef);
        const trackedSnap = await tx.get(trackedRef);
        if (!roomSnap.exists()) throw new Error('공유 상태 문서를 찾을 수 없습니다.');
        const remote = valuesFromDocs(roomSnap.data(), trackedSnap.exists() ? trackedSnap.data() : null);
        const merged = mergeStorageChanges(remote, before, after, mode, options.replace);
        for (const key of localOnlyKeys) {
          if (Object.hasOwn(after, key)) merged[key] = after[key];
          else delete merged[key];
        }
        const nextRevision = Math.max(Number(roomSnap.data().revision || 0), revision) + 1;
        const nextTrackedRevision = Number(trackedSnap.data()?.revision || 0) + 1;
        tx.set(roomRef, roomDocFromValues(merged, nextRevision));
        tx.set(trackedRef, trackedDocFromValues(merged, nextTrackedRevision));
        return { merged, revision: nextRevision };
      });
      revision = result.revision;
      if (queued === 1) {
        values = { ...result.merged };
        base = structuredClone(values);
      }
      notify('change');
      return { applied: true };
    }).catch(async (error) => {
      lastError = error;
      try {
        await reloadFromRemote();
      } catch {
        values = structuredClone(before);
        base = structuredClone(before);
      }
      notify('error');
      throw error;
    }).finally(() => { queued -= 1; });
    pending = run.catch(() => {});
    return run;
  }

  // --- initialise -------------------------------------------------------
  try {
    const appModule = await import(APP_URL);
    fs = await import(FS_URL);
    const app = appModule.initializeApp(firebaseConfig);
    try {
      db = fs.initializeFirestore(app, {
        localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() })
      });
    } catch {
      db = fs.getFirestore(app);
    }
    roomRef = fs.doc(db, 'rooms', roomId);
    trackedRef = fs.doc(db, 'rooms', roomId, 'data', 'tracked');

    const [roomDocSnap, trackedDocSnap] = await Promise.all([fs.getDoc(roomRef), fs.getDoc(trackedRef)]);
    if (!roomDocSnap.exists()) throw new Error('공유 상태 문서가 없습니다. Firebase 설정을 확인해 주세요.');
    const room = roomDocSnap.data();
    revision = Number(room.revision || 0);
    const remote = valuesFromDocs(room, trackedDocSnap.exists() ? trackedDocSnap.data() : null);
    values = { ...values, ...remote };
    base = structuredClone(remote);
    const initialized = room.initialized === true;
    const hasRemoteState = (() => {
      const parsed = valuesFromDocs(room, trackedDocSnap.exists() ? trackedDocSnap.data() : null);
      const nonEmpty = (raw) => {
        const value = json(raw, null);
        return Array.isArray(value) ? value.length > 0 : Boolean(value && Object.keys(value).length);
      };
      return ['jobHidden', 'jobFavorites', 'reviewedJobIds', 'jobStates', 'trackedJobs', 'manualJobs']
        .some((key) => nonEmpty(parsed[key]));
    })();

    if (!initialized || !hasRemoteState) {
      const imported = initialize ? await initialize() : await readLegacyIndexedDb(dbName);
      const importedValues = imported && typeof imported === 'object' ? imported : {};
      const merged = !initialized
        ? { ...remote, ...importedValues }
        : mergeStorageChanges(remote, {}, importedValues);
      for (const key of localOnlyKeys) if (Object.hasOwn(values, key)) merged[key] = values[key];
      const nextRevision = revision + 1;
      await writeRemote(merged, nextRevision, Number(trackedDocSnap.data()?.revision || 0) + 1);
      revision = nextRevision;
      values = { ...merged };
      base = structuredClone(values);
    } else if (!trackedDocSnap.exists()) {
      // The tracked document is created and maintained by this client.
      await writeRemote(values, revision + 1, 1);
      revision += 1;
      base = structuredClone(values);
    }

    const applyRemote = (data) => {
      if (!data || queued > 0 || failure) return;
      const nextRevision = Number(data.revision || 0);
      if (nextRevision <= revision) return;
      fs.getDoc(trackedRef).then((tracked) => {
        if (queued > 0 || failure) return;
        revision = nextRevision;
        const incoming = valuesFromDocs(data, tracked.exists() ? tracked.data() : null);
        values = { ...values, ...incoming };
        base = structuredClone(values);
        notify('change');
      }).catch(() => {});
    };

    fs.onSnapshot(roomRef, (snap) => {
      if (!snap.exists()) return;
      applyRemote(snap.data());
    }, (error) => {
      lastError = error;
      if (error?.code === 'permission-denied') readOnlyReason = error;
      notify('error');
    });
  } catch (error) {
    failure = error;
    readOnlyReason = error;
  }

  return api;
}
