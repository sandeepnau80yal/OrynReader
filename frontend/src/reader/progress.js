// An SPA navigation can mount the library while the previous reader is still saving.
const writes = new Map();

export async function waitForProgress(bookId) {
  if (bookId) await writes.get(bookId);
  else await Promise.all(writes.values());
}

function samePosition(a, b) {
  return a?.location === b?.location && a?.percentage === b?.percentage;
}

const draftKey = id => `oryn-pending:${id}`;

export function pendingProgress(id) {
  try {
    const pending = JSON.parse(sessionStorage.getItem(draftKey(id)));
    return pending?.location && Number.isFinite(pending.percentage) ? pending : null;
  } catch {
    return null;
  }
}

function storeDraft(id, value) {
  try {
    if (value) sessionStorage.setItem(draftKey(id), JSON.stringify(value));
    else sessionStorage.removeItem(draftKey(id));
  } catch {
    // Storage may be unavailable. Continue saving to the server.
  }
}

export function createProgressWriter(bookId, initial, save, onError, delay = 500) {
  let confirmed = initial;
  let latest = initial;
  let timer;

  async function drain() {
    while (!samePosition(latest, confirmed)) {
      const position = latest;
      try {
        await save(position);
        confirmed = position;
        onError(false);
      } catch {
        onError(true);
        if (position === latest) return;
      }
    }
    storeDraft(bookId, null);
  }

  function flush() {
    clearTimeout(timer);
    if (writes.has(bookId)) return writes.get(bookId);
    if (samePosition(latest, confirmed)) return;
    const task = drain().finally(() => writes.delete(bookId));
    writes.set(bookId, task);
    return task;
  }

  function update(location, percentage) {
    if (!location || !Number.isFinite(percentage)) return;
    const position = { location, percentage: Math.max(0, Math.min(1, percentage)) };
    if (samePosition(position, latest)) {
      if (samePosition(latest, confirmed) && !writes.has(bookId)) storeDraft(bookId, null);
      return;
    }
    latest = position;
    clearTimeout(timer);
    if (!writes.has(bookId) && samePosition(latest, confirmed)) {
      storeDraft(bookId, null);
      onError(false);
      return;
    }
    storeDraft(bookId, latest);
    timer = setTimeout(flush, delay);
  }

  return { update, flush };
}
