export function searchTerms(value: string) {
  const raw = value.toLocaleLowerCase('de-AT').normalize('NFC');
  const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
  return [fold(raw), fold(raw.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'))]
    .map(text => text.replace(/[^\p{L}\p{N}]+/gu, ''));
}

export function searchMatches(values: string[], query: string) {
  const fields = values.flatMap(searchTerms);
  return searchTerms(query).some(term => term && fields.some(field => field.includes(term)));
}
