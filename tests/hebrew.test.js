import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupVocabulary} from '../public/lookup.js';
import {hebrewExamples} from '../public/hebrew-examples.js';
import {validateBackup} from '../public/core.js';

test('literary and everyday examples match the surface form offline', async ()=>{
  let requests=0;
  assert.ok(hebrewExamples.size>=218);
  for(const [term,pair] of hebrewExamples){
    const result=await lookupVocabulary('“'+term+'!”',{language:'he',fetchImpl:()=>{requests++;}});
    assert.equal(result.translation,pair.translation);
    assert.match(result.translation,/[а-яё]/i);
    assert.ok(result.example.includes(term),term);
  }
  assert.equal(requests,0);
});

test('pointed, conjugated, and prefixed forms can resolve offline and survive backup', async ()=>{
  let requests=0;
  for(const [word,lemma,meaning] of [['כְּשֶׁנִּכְנַסְתִּי','נכנס','входить'],['כתבתם','כתב','писать'],['התרגשתי','התרגש','волноваться']]){
    const result=await lookupVocabulary(word,{language:'he',fetchImpl:()=>{requests++;}});
    assert.equal(result.baseWord,lemma);
    assert.ok(result.translation.includes(meaning));
    assert.ok(result.exampleSource.startsWith('https://ru.wiktionary.org/wiki/'));
    const card={id:'a',language:'he',word,createdAt:1,book:'',translation:result.translation,example:'',exampleSource:result.exampleSource};
    assert.deepEqual(validateBackup({version:1,words:[card]}),[card]);
  }
  assert.equal(requests,0);
});

test('English gloss from a Hebrew conjugation is translated as one sense',async()=>{
  const calls=[];
  const entry=await lookupVocabulary('התפלאתי',{language:'he',fetchImpl:async url=>{
    calls.push(new URL(url).searchParams.get('q'));
    return {ok:true,json:async()=>({responseStatus:200,responseData:{translatedText:'удивляться'}})};
  }});
  assert.deepEqual(calls,['to be surprised']);
  assert.equal(entry.translation,'удивляться');
  assert.equal(entry.baseWord,'התפלא');
});
