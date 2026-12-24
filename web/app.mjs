import {el,node,link,option,source,fail,download} from './dom.mjs';
import {compare,selection} from './model.mjs?v=history1';
import {showHistory} from './history.mjs';
const params=new URLSearchParams(location.search);
let data,shown=[],follow;
const categories=[
  ['Hostname changed','Different host'],['Protocol only','HTTP or HTTPS only'],
  ['Other edit','Other same-host edits'],['Added','Names added'],
  ['Removed','Names removed'],['Unchanged','Same link']
];
function setBreakdown(){
  for(const [kind,title] of categories){
    const b=node('button');
    b.type='button';
    b.value=kind;
    b.append(node('strong'),node('span',title));
    b.onclick=()=>{
      el('mode').value=el('mode').value===kind?'All':kind;
      el('query').value='';
      render();
    };
    el('breakdown').append(b);
  }
}
function editionLink(edition,when){
  const archived=edition.source.includes('web.archive.org/');
  if(archived) return link(when+' archive ↗',edition.source.replace('id_/','/'));
  return link(when+' saved URLs (JSON)','./data.json');
}
function address(url) {
  if(!url) return node('td','—');
  const cell=node('td',undefined,'wrap');
  cell.append(link(url,url));return cell;
}
function render(){
  const before=data.editions.find(e=>e.date===el('from').value), after=data.editions.find(e=>e.date===el('to').value);
  for(const o of el('from').options)o.disabled=o.value>after.date;
  for(const o of el('to').options)o.disabled=o.value<before.date;
  const all=compare(before.rows,after.rows);
  const mode=el('mode').value;
  const edits=all.filter(r=>r.state==='Destination changed').length;
  const protocol=all.filter(r=>r.kind==='Protocol only').length;
  el('breakdown-story').textContent=edits
    ? 'For '+protocol+' of the '+edits+' edited links, only HTTP or HTTPS changed.'
    : 'Every name listed in both editions kept the same link.';
  for(const button of el('breakdown').children){
    button.querySelector('strong').textContent=all.filter(r=>r.kind===button.value).length;
    button.setAttribute('aria-pressed',button.value===mode);
  }
  el('clear').hidden=mode==='All' && !el('query').value;
  const query=el('query').value;
  shown=query.startsWith('=') ? selection(all,mode,'').filter(r=>r.name===query.slice(1)) : selection(all,mode,query);
  el('summary').textContent=shown.length+(shown.length===1?' matching name · ':' matching names · ')+Object.keys(before.rows).length+' earlier entries · '+Object.keys(after.rows).length+' later entries.';
  el('sources').replaceChildren(editionLink(before,'Earlier'),editionLink(after,'Later'));
  const output=shown.map(r=>{
    const tr=node('tr'), title=node('th'), button=node('button',r.name);
    title.scope='row';
    button.type='button';
    button.title='Follow this name through all editions';
    button.onclick=()=>follow(r.name);
    title.append(button);
    tr.append(title,node('td',r.kind),address(r.old),address(r.current));
    return tr;
  });
  el('rows').replaceChildren(...output);
  const url=new URL(location.href);for(const k of ['from','to','mode'])url.searchParams.set(k,el(k).value);
  url.searchParams.set('q',el('query').value);history.replaceState(null,'',url);
}
async function start(){
  data=await source();const editions=data.editions;
  for(const id of ['from','to'])for(const edition of editions)option(id,edition.date,edition.date);
  const valid=d=>editions.some(e=>e.date===d);
  const last=editions.at(-1);el('to').value=valid(params.get('to'))?params.get('to'):last.date;
  const previous=editions.filter(e=>e.date<el('to').value).at(-1)??editions[0];
  el('from').value=valid(params.get('from'))&&params.get('from')<=el('to').value?params.get('from'):previous.date;
  el('query').value=params.get('q')??'';
  if([...el('mode').options].some(o=>o.value===params.get('mode')))el('mode').value=params.get('mode');
  for(const id of ['from','to','mode','query'])el(id).addEventListener(id==='query'?'input':'change',render);
  setBreakdown();
  follow=showHistory(editions,params,(from,to,name)=>{
    el('from').value=from;
    el('to').value=to;
    el('mode').value='All';
    el('query').value='='+name;
    render();
    el('compare').focus();
    location.hash='compare';
  });
  el('clear').onclick=()=>{
    el('mode').value='All';
    el('query').value='';
    render();
    el('query').focus();
  };
  el('status').textContent=editions.length+' saved directory editions · Current directory checked '+data.retrieved;
  el('certs').replaceChildren(...Object.entries(data.certificates).map(([host,group])=>{
    const card=node('article');card.append(node('h3',host,'wrap'),node('p',group.count+' reported issuances','strong'),node('p',Object.entries(group.issuers).map(([name,n])=>name+' ('+n+')').join(', ')||'No issuer listed.'),node('small','Retrieved '+group.date));return card;
  }));
  el('csv').onclick=()=>download('directory-changes.csv',['Institution','Change','Earlier edition','Earlier URL','Later edition','Later URL','Edit detail'],shown.map(r=>[r.name,r.state,el('from').value,r.old,el('to').value,r.current,r.kind]));
  render();
  if(location.hash==='#compare') el('compare').scrollIntoView();
}
start().catch(fail);
