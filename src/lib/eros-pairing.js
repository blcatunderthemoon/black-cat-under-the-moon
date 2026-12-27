import { passesHardFilter } from './matching.js';
import { computeCompatibility } from './intelligence.js';

// Highest eligible pair first. Tie order is stable across previews of the same pool.
export function selectPairs(entries,rules,verified=new Set(),blocked=new Set()) {
  const pool=Object.entries(entries).filter(([,a])=>a?.age>=rules.minAge && a.age<=rules.maxAge)
    .sort(([a],[b])=>a.localeCompare(b));
  const edges=[];
  for(let i=0;i<pool.length;i++) {
    const [left,a]=pool[i];
    for(const [right,b] of pool.slice(i+1)) {
      if(blocked.has([left,right].sort().join("|")) || !passesHardFilter(a,b)) continue;
      const {match,finalScore}=computeCompatibility(a,b);
      if(match && finalScore>=rules.minScore) edges.push({left,right,finalScore,priority:Number(verified.has(left))+Number(verified.has(right))});
    }
  }
  const used=new Set(),pairs=[];
  for(const {left,right} of edges.sort((a,b)=>b.finalScore-a.finalScore || b.priority-a.priority)){
    if(used.has(left)||used.has(right)) continue;
    pairs.push([left,right]);
    used.add(left);
    used.add(right);
    if(used.size>=rules.limit) break;
  }
  return pairs;
}
