import './style.css';
import './chat.css';
import { createChat } from './chat.js';
import { enableTabSwipe } from './tab-swipe.js';

let chat;
function notesChat() {
  let scope = localStorage.getItem('notes-chat-scope');
  if (!/^[a-f0-9]{32}$/.test(scope ?? '')) {
    scope = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('notes-chat-scope', scope);
  }
  return createChat({
    note: 'Messages are sent to your configured provider when AI is enabled.',
    request(action, payload) {
      const headers = { 'Content-Type': 'application/json', 'X-Chat-Scope': scope };
      if (action === 'history') return api('chat', { headers });
      if (action === 'clear') return api('chat/clear', { method: 'POST', headers });
      if (action === 'diagnose') return api('chat/diagnose', { headers });
      const path = action === 'edit' ? 'chat/edit' : action === 'retry' ? 'chat/retry' : 'chat';
      return api(path, { method: 'POST', headers, body: JSON.stringify(payload) });
    }
  });
}
const tabAliases = new Map([
  ...['communication', 'comms', 'messages', 'review'].map(name => [name, 'Communication']),
  ...['opportunities', 'opportunity', 'jobs', 'roles', 'portals'].map(name => [name, 'Opportunities']),
  ...['people', 'person', 'contacts'].map(name => [name, 'People'])
]);

function resolveTab(value = '') {
  return tabAliases.get(value.replace(/^#?\/*/, '').split('?')[0].trim().toLowerCase());
}

const search = new URLSearchParams(location.search);
const app = document.querySelector('#app');
let data;
let tab = resolveTab(search.get('tab') ?? '') || resolveTab(search.get('sub_tag') ?? '')
  || resolveTab(location.hash) || 'Communication';

function selectTab(next, updateAddress = false) {
  if (updateAddress) {
    const url = new URL(location.href);
    url.searchParams.delete('tab');
    url.searchParams.delete('sub_tag');
    url.hash = next.toLowerCase();
    history.replaceState(null, '', url);
  }
  if (tab === next) return;
  tab = next;
  if (data) render();
}

window.addEventListener('hashchange', () => {
  const next = resolveTab(location.hash);
  if (next) selectTab(next);
});

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,options={}){const r=await fetch('/api/'+path,{headers:{'Content-Type':'application/json'},...options});const j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error),{status:r.status,messages:j.messages});return j}async function load(){data=await api('data');render()}
const groups={Communication:['Follow-ups','Calls','Meetings','Archive'],Opportunities:['Roles','Collaborations','Watchlist'],People:['Shortlist','Contacts','Warm Paths','Circles','Organizations','Archive']};
function collection(g){return tab==='Communication'?'communication':tab==='Opportunities'?'opportunities':g==='Circles'?'circles':g==='Organizations'?'organizations':'people'}
function card(g){const coll=collection(g),items=(data[coll]||[]).filter(x=>coll==='circles'||coll==='organizations'||(x.group||'Contacts')===g);return `<details class="card"><summary><span>${esc(g==='Warm Paths'?'Warm':g==='Follow-ups'?'Followups':g)}</span><small>${g==='Warm Paths'?'Find a connection':items.length+' items'} <b>⌄</b></small></summary><div class="inside">${g==='Warm Paths'?`<p>Find the shortest path through your connections.</p><div class="row"><select id="from">${data.people.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select><select id="to">${data.people.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select><button id="path">Find path</button></div><p id="path-result"></p>`:`<input class="filter" placeholder="Filter ${esc(g.toLowerCase())}" aria-label="Filter ${esc(g)}"><div class="items">${items.map(x=>`<article data-search="${esc((x.name||x.title)+' '+(x.note||'')+' '+(x.role||'')+' '+(x.stage||''))}"><div><strong>${esc(x.name||x.title)}</strong><p>${esc(x.role||x.note||'')}${x.role&&x.note?' · '+esc(x.note):''}</p></div><div class="actions">${x.stage?`<span class="tag">${esc(x.stage)}</span>`:''}<button class="edit" data-coll="${coll}" data-id="${esc(x.id)}">Edit</button><button class="delete" data-coll="${coll}" data-id="${esc(x.id)}">Delete</button></div></article>`).join('')||'<p class="empty">Nothing here yet.</p>'}</div><button class="add" data-group="${esc(g)}" data-coll="${coll}">+ Add ${coll==='people'?'person':'item'}</button>`}</div></details>`}
const collapseIcon='<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg>';
function syncCollapseAll(){const btn=document.querySelector('#collapse-all');if(!btn)return;btn.disabled=!document.querySelector('main details.card[open]')}
function render(){app.innerHTML=`<div class="shell"><header><div><span class="eyebrow">YOUR RELATIONSHIPS, THOUGHTFULLY</span><h1>Network <em>CRM</em></h1><p>A little space for people and possibilities.</p></div><div class="header-actions"><button type="button" id="collapse-all" aria-label="Collapse all open sections" title="Collapse all" disabled>${collapseIcon}</button><button type="button" id="theme" aria-label="Toggle light or dark mode">◐</button></div></header><nav aria-label="Main navigation">${Object.keys(groups).map(t=>`<button data-tab="${t}" class="${tab===t?'active':''}">${t}</button>`).join('')}</nav><main><div class="sectionhead"><div><span class="eyebrow">YOUR SPACE</span><h2>${tab}</h2></div>${tab==='People'?'<label class="import">Import CSV<input id="csv" type="file" accept=".csv,text/csv" hidden></label>':''}</div>${groups[tab].map(card).join('')}${tab==='Communication'?`<div id="notes-chat"></div>`:''}</main><footer>Made for meaningful connections.</footer></div>`;bind();const notes=document.querySelector('#notes-chat');if(notes)notes.append(chat??=notesChat())}
function bind(){document.querySelectorAll('[data-tab]').forEach(b=>b.onclick = () => selectTab(b.dataset.tab, true));document.querySelector('#collapse-all').onclick=()=>{document.querySelectorAll('main details.card[open]').forEach(d=>{d.open=false});syncCollapseAll()};document.querySelectorAll('main details.card').forEach(d=>d.addEventListener('toggle',syncCollapseAll));syncCollapseAll();document.querySelector('#theme').onclick=()=>{document.documentElement.classList.toggle('dark');localStorage.setItem('theme',document.documentElement.classList.contains('dark')?'dark':'light')};document.querySelectorAll('.filter').forEach(i=>i.oninput=()=>i.nextElementSibling.querySelectorAll('article').forEach(a=>a.hidden=!a.dataset.search.toLowerCase().includes(i.value.toLowerCase())));document.querySelectorAll('.add').forEach(b=>b.onclick=async()=>{let title=prompt('Name or title');if(!title?.trim())return;let note=prompt('Notes (optional)')||'';const person=b.dataset.coll==='people';await api(b.dataset.coll,{method:'POST',body:JSON.stringify(person?{name:title.trim(),group:b.dataset.group,note,connections:[]}:{title:title.trim(),group:b.dataset.group,note,stage:b.dataset.coll==='opportunities'?'Exploring':undefined})});await load()});document.querySelectorAll('.edit').forEach(b=>b.onclick=async()=>{const x=data[b.dataset.coll].find(i=>i.id===b.dataset.id);let title=prompt('Name or title',x.name||x.title);if(title===null)return;let note=prompt('Notes',x.note||'');if(note===null)return;let patch={note,[x.name?'name':'title']:title};if(b.dataset.coll==='opportunities'){let stage=prompt('Stage',x.stage||'');if(stage===null)return;patch.stage=stage}if(b.dataset.coll==='people'){let connections=prompt('Connected people IDs, comma separated (see IDs in exported data)',(x.connections||[]).join(','));if(connections===null)return;patch.connections=connections.split(',').map(s=>s.trim()).filter(Boolean)}await api(`${b.dataset.coll}/${b.dataset.id}`,{method:'PATCH',body:JSON.stringify(patch)});await load()});document.querySelectorAll('.delete').forEach(b=>b.onclick=async()=>{if(confirm('Delete this item?')){await api(`${b.dataset.coll}/${b.dataset.id}`,{method:'DELETE'});await load()}});let path=document.querySelector('#path');if(path)path.onclick=async()=>{let r=await api(`path?from=${encodeURIComponent(document.querySelector('#from').value)}&to=${encodeURIComponent(document.querySelector('#to').value)}`);document.querySelector('#path-result').textContent=r.path.length?r.path.join(' → '):'No path recorded.'};let csv=document.querySelector('#csv');if(csv)csv.onchange=async()=>{try{const rows=parseCSV(await csv.files[0].text());const headers=rows.shift().map(x=>x.trim().toLowerCase());const n=headers.indexOf('name');if(n<0)throw Error('CSV needs a name column');for(const row of rows){if(!row[n]?.trim())continue;const get=k=>row[headers.indexOf(k)]||'';await api('people',{method:'POST',body:JSON.stringify({name:row[n].trim(),role:get('role'),note:get('note'),group:'Contacts',connections:[]})})}await load()}catch(e){alert(e.message)}}}
function parseCSV(s){let rows=[],row=[],cell='',quoted=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell=''}else cell+=c}if(quoted)throw Error('Unclosed quote in CSV');row.push(cell);if(row.some(Boolean))rows.push(row);return rows}
if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark');enableTabSwipe({panel:'main',tabs:'nav button[data-tab]',active:'.active'});load().catch(e=>{app.textContent='Could not load CRM: '+e.message});if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js');
