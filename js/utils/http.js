/**
 * HTTP com timeout, cancelamento, controle de concorrência e cache opcional.
 * Todo conteúdo externo é tratado como dado não confiável pelos provedores.
 */

export class HttpError extends Error {
  constructor(message, { status = 0, kind = 'network' } = {}) {
    super(message);
    this.status = status;
    this.kind = kind; // network | timeout | http | parse | aborted
  }
}

/** Limita o número de requisições simultâneas (fila FIFO). */
export function createLimiter(max = 2) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active--;
        next();
      });
  };
  return (fn) => new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject });
    next();
  });
}

export async function fetchJson(url, { timeoutMs = 8000, signal, headers = {} } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort('timeout'), timeoutMs);
  const onAbort = () => ctrl.abort('aborted');
  if (signal) {
    if (signal.aborted) ctrl.abort('aborted');
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json', ...headers }, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new HttpError(`HTTP ${res.status}`, { status: res.status, kind: 'http' });
    try {
      return await res.json();
    } catch {
      throw new HttpError('Resposta inválida', { kind: 'parse' });
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (ctrl.signal.aborted) {
      const reason = ctrl.signal.reason === 'timeout' ? 'timeout' : 'aborted';
      throw new HttpError(reason === 'timeout' ? 'Tempo de resposta excedido' : 'Requisição cancelada', { kind: reason });
    }
    throw new HttpError('Falha de conexão', { kind: 'network' });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/** Cache em memória + sessionStorage (opcional) com expiração. */
export function createCache({ namespace, ttlMs = 3600_000, persist = false, maxEntries = 300 } = {}) {
  const mem = new Map();
  const storage = (() => {
    if (!persist) return null;
    try {
      const s = globalThis.sessionStorage;
      s.setItem('__do_probe', '1');
      s.removeItem('__do_probe');
      return s;
    } catch {
      return null;
    }
  })();
  const key = (k) => `do:${namespace}:${k}`;
  return {
    get(k) {
      const now = Date.now();
      let e = mem.get(k);
      if (!e && storage) {
        try {
          e = JSON.parse(storage.getItem(key(k)) || 'null');
          if (e) mem.set(k, e);
        } catch {
          e = null;
        }
      }
      if (!e) return undefined;
      if (e.exp < now) {
        mem.delete(k);
        storage?.removeItem(key(k));
        return undefined;
      }
      return e.value;
    },
    set(k, value) {
      const e = { value, exp: Date.now() + ttlMs };
      mem.set(k, e);
      if (mem.size > maxEntries) mem.delete(mem.keys().next().value);
      try {
        storage?.setItem(key(k), JSON.stringify(e));
      } catch {
        /* armazenamento cheio ou indisponível: segue apenas em memória */
      }
    },
  };
}
