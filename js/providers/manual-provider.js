/**
 * Registros informados manualmente pelo usuário (perfumes não encontrados).
 * Ficam apenas no navegador do usuário, identificados como "informado por você",
 * e nunca são enviados para a base pública.
 */
import { DataProvider } from './base-provider.js';
import { sanitizeInput, slugify } from '../utils/text.js';

export const MANUAL_CATEGORIES = ['designer', 'nicho', 'arabe', 'nacional', 'artesanal', 'contratipo', 'outra'];

export class ManualProvider extends DataProvider {
  constructor() {
    super({ id: 'manual', label: 'Informado por você', kind: 'local', enabled: true });
  }

  setContext({ model }) {
    this.model = model;
  }

  /**
   * Cria um registro no formato interno a partir do formulário.
   * Apenas as características informadas são usadas — nada é inferido ou inventado.
   */
  create({ name, brand, category, family, dims = [], notes = [], intensity = null }) {
    const n = sanitizeInput(name, 80);
    const b = sanitizeInput(brand, 60) || 'Marca não informada';
    if (!n) throw new Error('Informe o nome do perfume.');
    const validDims = dims.filter((d) => this.model.dimIndex.has(d)).slice(0, 8);
    const noteIds = notes.map((x) => this.model.resolveNote(x)?.id).filter(Boolean).slice(0, 30);
    const familyId = this.model.familyById.has(family) ? family : null;
    if (!validDims.length && !noteIds.length && !familyId) {
      throw new Error('Indique ao menos uma característica, família ou nota que você conhece.');
    }
    const record = {
      id: `manual:${slugify(b)}-${slugify(n)}`,
      name: n,
      brand: b,
      category: MANUAL_CATEGORIES.includes(category) ? category : 'outra',
      audience: null,
      family: familyId,
      dims: Object.fromEntries(validDims.map((d) => [d, 1])),
      notes: { flat: [...new Set(noteIds)] },
      intensity: [1, 2, 3, 4].includes(Number(intensity)) ? Number(intensity) : null,
      price: null,
      source: { provider: 'manual', sourceId: null, url: null },
      provenance: { type: 'usuario' },
    };
    const f = this.model.vectorize(record);
    record.accords = this.model.topDims(f.vector, 5);
    record.completeness = this.model.completeness(record);
    return record;
  }
}
