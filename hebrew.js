import {hebrewExamples} from './hebrew-examples.js';

// Only split attached particles if the rest is a known word. Try a single
// particle first so בבית resolves to בית, not to a shorter suffix.
const prefixes = ['ו','ה','ב','ל','מ','כ','ש','וב','וה','ול','ומ','וכ','וש','שה','שב','של','שמ','שכ','מה','כש','ושה','ושב','ושל','ושמ','וכש','כשה','וכשה'];

export async function findHebrew(query) {
  query = query.replace(/[\u200e\u200f]/g,'').trim()
    .replace(/^[“"«(]+|[”"»).,!?;:׃]+$/g,'').replace(/\s+/g,' ');
  if (!/[א-ת]/.test(query)) return null;
  const pair = hebrewExamples.get(query);
  if (pair) return {status:'found',definition:'',...pair};
  let index;
  try { index = await import('./hebrew-data.js'); }
  catch { return null; } // Keep online lookup usable during cache updates.

  function match(word) {
    const record = index.entries[index.forms[word]];
    if (!record) return null;
    const [lemma,translation,definition='',example=''] = record;
    return {
      status:'found', translation, definition, example,
      baseWord:lemma === query ? '' : lemma,
      exampleSource:'https://' + (translation?'ru':'en') + '.wiktionary.org/wiki/' + encodeURIComponent(lemma)
    };
  }
  const exact = match(query);
  if (exact || query === 'שלום') return exact;
  for (const prefix of prefixes) {
    if (!query.startsWith(prefix)) continue;
    const rest = query.slice(prefix.length);
    if (!/^[א-ת]{3,}$/.test(rest)) continue;
    const known = hebrewExamples.get(rest);
    if (known) return {status:'found',definition:'',baseWord:rest,...known};
    const result = match(rest);
    if (result) return result;
  }
  return null;
}
