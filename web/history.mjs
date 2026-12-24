import {el,node,link,option} from './dom.mjs';
import {historyFor,editedParts} from './model.mjs?v=history1';

const starters=[
  ['Bank of Canada','Bank of Canada'],
  ['Canada Post','Canada Post'],
  ['Passport Program','Passports'],
  ['Canadian Coast Guard','Coast Guard'],
];
const label={
  'Protocol only':'Only HTTP or HTTPS changed',
  'Other edit':'Same host, edited address',
  'Hostname changed':'Different host',
  'Added':'Name appeared',
  'Removed':'Name disappeared',
  'Unchanged':'Same link',
  'Not listed':'Name absent',
  'First edition':'Starting link'
};

function explain(track){
  const changes=track.filter(e=>!['Not listed','First edition','Unchanged'].includes(e.kind));
  const last=changes.at(-1);
  if(!last) return 'The same address appears in every saved edition for this name.';
  const first=track[track.indexOf(last)-1];
  const when='Between '+first.date+' and '+last.date+', ';
  switch(last.kind){
    case 'Added': return when+'the name appeared in the directory. The service may have existed long before its entry.';
    case 'Removed': return when+'this name disappeared from the list. A rename could also explain that.';
    case 'Protocol only': return when+'the directory changed '+new URL(last.old).protocol.slice(0,-1).toUpperCase()+' to '+new URL(last.current).protocol.slice(0,-1).toUpperCase()+'. The rest of the address stayed the same. The website may already have supported HTTPS.';
    case 'Hostname changed': return when+'the directory switched from '+new URL(last.old).hostname+' to '+new URL(last.current).hostname+'. These dates tell us when the links were observed. The old address may still work.';
    default: return when+'the directory edited the link while keeping the same host, '+new URL(last.current).hostname+'. You can compare the full addresses below.';
  }
}

export function showHistory(editions,params,inspect){
  const names=[...new Set(editions.flatMap(d=>Object.keys(d.rows)))].sort((a,b)=>a.localeCompare(b,'en-CA'));
  for(const name of names) option('institution',name,name);
  const select=el('institution');
  const preset=[params.get('follow'),params.get('q'),'Bank of Canada'].find(n=>names.includes(n));
  if(preset) select.value=preset;
  const picks=starters.filter(([name])=>names.includes(name)).map(([name,short])=>{
    const b=node('button',short);
    b.type='button';
    b.value=name;
    b.onclick=()=>choose(name,true);
    return b;
  });
  el('picks').replaceChildren(...picks);
  function choose(name,publish){
    select.value=name;
    for(const button of picks) button.setAttribute('aria-pressed',name===button.value);
    const track=historyFor(editions,name);
    el('history-heading').textContent=name+' · What changed in the link?';
    el('meaning').textContent=explain(track);
    el('trail').replaceChildren(...track.map(({date,source,current,old,kind},i)=>{
      const item=node('li'), when=node('time',date), value=node('code');
      when.dateTime=date;
      const [start,edit,end]=editedParts(old,current);
      value.append(current?start:'No entry under this name');
      if(edit) value.append(node('mark',edit));
      value.append(end);
      const archived=source.includes('web.archive.org/');
      const src=link(archived?'Archived directory ↗':'Current directory ↗',source.replace('id_/','/'));
      item.append(when,node('b',label[kind]),value,src);
      if(i && (current||old)){
        const compare=node('button','Compare with '+track[i-1].date+' ↓');
        compare.type='button';
        compare.onclick=()=>inspect(track[i-1].date,date,name);
        item.append(compare);
      }
      return item;
    }));
    el('trail').scrollTop=el('trail').scrollHeight;
    const params=new URLSearchParams({follow:name});
    el('share-trail').href='?'+params+'#history';
    if(publish){
      const url=new URL(location.href);
      url.searchParams.set('follow',name);
      url.hash='history';
      history.replaceState(null,'',url);
    }
  }
  select.onchange=()=>choose(select.value,true);
  choose(select.value,false);
  el('history').hidden=false;
  if(location.hash==='#history') el('history').scrollIntoView();
  return name=>{
    choose(name,true);
    el('history-heading').focus();
    el('history').scrollIntoView();
  };
}
