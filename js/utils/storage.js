/**
 * Persistência local (somente no navegador do usuário). Tolerante a navegadores
 * que bloqueiam o armazenamento (modo privado, navegadores internos de apps).
 */
export function createStore(key) {
  let available = true;
  try {
    localStorage.setItem(`${key}:probe`, '1');
    localStorage.removeItem(`${key}:probe`);
  } catch {
    available = false;
  }
  return {
    available,
    load() {
      if (!available) return null;
      try {
        return JSON.parse(localStorage.getItem(key) || 'null');
      } catch {
        return null;
      }
    },
    save(value) {
      if (!available) return;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* cota excedida: ignora silenciosamente */
      }
    },
    clear() {
      if (!available) return;
      try {
        localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
}
