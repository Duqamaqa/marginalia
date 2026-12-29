"""Build from the two Kaikki extracts documented in README.md (Python 3.9+)."""
import json, re
from pathlib import Path

def normalize(word):
    return re.sub('[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]', '', word).rstrip('־')

def entries(path):
    for row in map(json.loads, open(path, encoding='utf8')):
        word = normalize(row['word'])
        if row['pos'] in ('root','name','character','symbol','prefix','suffix','punct') or not re.fullmatch('[א-ת][א-ת ״׳־-]+', word):
            continue
        for sense in row.get('senses', []):
            if set(sense.get('tags', [])) & {'form-of','alt-of','obsolete','archaic','no-gloss'}:
                continue
            gloss = (sense.get('glosses') or [''])[-1].replace('\u0301','').strip()
            if gloss and len(gloss.encode()) < 460:
                yield word, row, gloss, sense
                break

records, forms, russian = [], {}, {}
def add(word, row, record, priority):
    idx = len(records)
    records.append(record)
    def index(key, score):
        if score > forms.get(key, (-1,))[0]:
            forms[key] = (score, idx)
    index(word, priority+10)
    for form in row.get('forms', []):
        tags=set(form.get('tags', []))
        if tags & {'class','passive','active','root','romanization','verbal-noun','archaic','obsolete'}:
            continue
        key=normalize(form['form'])
        if re.fullmatch('[א-ת]{2,}',key):
            index(key, priority - int('possessed-form' in tags))
            if 'יי' in word and 'יי' not in key and word.replace('יי','י') in key:
                index(key.replace(word.replace('יי','י'),word),priority-1)

for word, row, gloss, sense in entries('tmp/ru.jsonl'):
    if not re.search('[а-яё]',gloss,re.I) or re.search('форма |вариант написания|см\\. ',gloss,re.I):
        continue
    russian.setdefault((word,row['pos']),gloss)
    add(word,row,[word,gloss],5)
for word, row, gloss, sense in entries('tmp/he.jsonl'):
    ru = russian.get((word,row['pos']))
    if ru:
        add(word,row,[word,ru],5)
    elif re.search('[a-z]',gloss,re.I) and not re.search('form of |spelling of |tense of |infinitive .*of |infinitive of |past of ',gloss,re.I):
        example = next((e['text'] for e in sense.get('examples',[]) if not e.get('ref') and
            5<len(e.get('text',''))<145 and re.search('[א-ת]',e['text']) and e['text'][-1] in '.!?'), '')
        add(word,row,[word,'',gloss,example],3)

# Deduplicate records and drop unused senses. שלום has a built-in greeting.
forms.pop('שלום',None)
used, keys = {}, {}
for key, (_,idx) in sorted(forms.items()):
    keys[key]=used.setdefault(tuple(records[idx]),len(used))
with Path('public/hebrew-data.js').open('w', encoding='utf8') as out:
    out.write('// Adapted from Russian and English Wiktionary contributors via Kaikki.org, CC BY-SA 4.0. See README.md.\n')
    for name,value in [('entries',list(used)),('forms',keys)]:
        out.write('export const '+name+'='+json.dumps(value,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(keys), 'forms;',sum(bool(records[idx][1]) for _,idx in forms.values()), 'with Russian meanings')
