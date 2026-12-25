import { NEXT_CATALOG } from "./catalog.js";

export function catalogStatus(state) {
  return {
    version: state.catalog.version,
    updatedAt: state.catalog.updatedAt,
    notes: state.catalog.notes,
    brands: state.catalog.codesets.length,
  };
}

export function updateCatalog(state, incoming = NEXT_CATALOG) {
  if (incoming.version === state.catalog.version) {
    return { state, changed: false, message: "Las firmas ya están al día" };
  }
  return {
    state: { ...state, catalog: incoming },
    changed: true,
    message: `Firmas ${incoming.version}`,
  };
}
