const tagged=/^(threads|ig)_[a-z0-9]{1,24}$/;
const named=new Set(['referral','direct','unknown']);

export function normalizeChannel(value){
  const code=String(value||'').trim().toLowerCase();
  if(tagged.test(code) || named.has(code)) return code;
  return 'unknown';
}

export function channelFromSearch(search){
  try{
    const params=search instanceof URLSearchParams?search:new URLSearchParams(String(search||'').replace(/^\?/,''));
    return normalizeChannel(params.get('c'));
  }catch{
    return 'unknown';
  }
}

export function hideSmallChannels(counts,min=5){
  const shown=[],hidden=[];
  let other=0;
  for(const [channel,n] of Object.entries(counts||{})){
    if(!Number.isInteger(n) || n<=0) continue;
    if(channel!=='other' && n>=min) shown.push({channel,n});
    else { hidden.push(channel); other+=n; }
  }
  if(other>=min) shown.push({channel:'other',n:other});
  shown.sort((a,b)=>b.n-a.n || a.channel.localeCompare(b.channel));
  return {shown,hidden:hidden.length>0 && other<min,otherHidden:other>0 && other<min};
}
