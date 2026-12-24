import type {DocumentType} from './public-documents';

export const collections = {articles: 'knowledge', industries: 'industries', projects: 'projects'} as const;
export type Collection = keyof typeof collections;
export function resolveCollection(value: string): {collection: Collection; type: DocumentType} | null {
  if (!Object.hasOwn(collections, value)) return null;
  const collection = value as Collection;
  return {collection, type: collections[collection]};
}
