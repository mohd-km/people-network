import test from 'node:test';import assert from 'node:assert/strict';import {route,summarize,followups,warmPath,prepare,diagnose} from '../server/engine.js';
test('local preparation identifies follow-ups without a key',async()=>{const r=await prepare('Discussed research. Share the notes tomorrow.', '');assert.match(r.summary,/Discussed/);assert.deepEqual(r.followups,['Share the notes tomorrow.']);assert.equal(r.route,'fast')});
test('routes complex inputs',()=>assert.equal(route('Compare these connections'),'think'));
test('summaries retain at most three sentences',()=>assert.equal(summarize('One. Two. Three. Four.'),'One. Two. Three.'));
test('finds shortest paths and handles disconnected people',()=>{let p=[{id:'a',name:'A',connections:['b']},{id:'b',name:'B',connections:['c']},{id:'c',name:'C',connections:[]},{id:'d',name:'D'}];assert.deepEqual(warmPath(p,'a','c'),['A','B','C']);assert.deepEqual(warmPath(p,'a','d'),[])});
test('provider configuration fails clearly without a key',async()=>{const {runProvider}=await import('../server/providers.js');await assert.rejects(runProvider('openai','notes',{}),/OPENAI_API_KEY/)});
test('diagnose reports local rules, CLI availability, and missing keys',async()=>{
  const local=await diagnose({});
  assert.equal(local.ok,true);
  assert.match(local.summary,/Local rules/);
  const mixed=await diagnose(
    {PROVIDER_ORDER:'claude,agy,openai'},
    {findCli:async cmd=>cmd==='claude'}
  );
  assert.equal(mixed.ok,true);
  assert.deepEqual(mixed.checks.map(c=>[c.name,c.ok]),[['claude',true],['agy',false],['openai',false]]);
});
