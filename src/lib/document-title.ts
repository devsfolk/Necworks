import type {PublicDocument} from './public-documents';

export function documentTitle(item: PublicDocument) {
  return 'title_en' in item ? {en: item.title_en, ur: item.title_ur} : {en: item.name_en, ur: item.name_ur};
}
