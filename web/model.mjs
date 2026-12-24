export function changeKind(old,current){
  if (!old && !current) return 'Not listed';
  if (!old) return 'Added';
  if (!current) return 'Removed';
  if (old===current) return 'Unchanged';
  if (new URL(old).hostname!==new URL(current).hostname) return 'Hostname changed';
  if (old.replace(/^https?:/i,'')===current.replace(/^https?:/i,'')) return 'Protocol only';
  return 'Other edit';
}

export function compare(earlier,later) {
  return [...new Set([...Object.keys(earlier),...Object.keys(later)])].sort((a,b)=>a.localeCompare(b,'en-CA')).map(name=>{
    const old=earlier[name]??'', current=later[name]??'';
    const state=!old?'Added':!current?'Removed':old===current?'Unchanged':'Destination changed';
    const kind=changeKind(old,current);
    return {name,old,current,state,kind,hostChanged:kind==='Hostname changed'};
  });
}
export function selection(rows,mode,query) {
  const text=query.trim().toLowerCase();
  return rows.filter(r=>(mode==='All'||mode==='Changes'&&r.state!=='Unchanged'||r.state===mode||mode===r.kind) &&
    [r.name,r.old,r.current].some(s=>s.toLowerCase().includes(text)));
}

// Slice the unmodified listing so that a scheme, slash, query or fragment
// cannot disappear through URL normalization. Highlight the smallest one-span edit.
export function editedParts(previous,next) {
  if (!previous || !next || previous===next) return [next,'',''];
  let start=0,end=0;
  const limit=Math.min(previous.length,next.length);
  while(start<limit && previous[start]===next[start]) start++;
  while(end<limit-start && previous.at(-1-end)===next.at(-1-end)) end++;
  return [next.slice(0,start),next.slice(start,next.length-end),next.slice(next.length-end)];
}

export function historyFor(editions,name){
  return editions.map(({date,source,rows},i)=>{
    const current=rows[name]??'';
    const old=i ? editions[i-1].rows[name]??'' : '';
    return {date,source,current,old,kind:i?changeKind(old,current):(current?'First edition':'Not listed')};
  });
}
