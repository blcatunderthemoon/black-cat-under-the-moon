import {validateDisplayName} from './display-name-policy.js';
import { parseAnswers, questionnaireVersion as version } from './eros-questions.js';
import { selectPairs } from './eros-pairing.js';
import { Redis } from '@upstash/redis';
import { initial, validRules } from './eros-rules.js';
import { normalizeChannel } from './moon-channel.js';

// One atomic operation for rule changes and admission, including concurrent last-seat requests.
const script = `
local key = KEYS[1]
local saved = redis.call('HGET', key, 'rules')
local defaults = cjson.decode(ARGV[1])
local rules = saved and cjson.decode(saved) or defaults
rules.minAge = rules.minAge or defaults.minAge
rules.maxAge = rules.maxAge or defaults.maxAge
rules.applications = rules.applications or defaults.applications
rules.minScore = rules.minScore or defaults.minScore
rules.closeAt = rules.closeAt or 0
local batch = redis.call('HGET',key,'batch')
if not batch and (rules.minAge<defaults.minAge or rules.maxAge>defaults.maxAge) then
  rules.minAge=defaults.minAge
  rules.maxAge=defaults.maxAge
end
-- Round 001: migrate legacy settings before matching, never rewrite a finalized pool.
if not batch and rules.capacityVersion~=2 then
  rules.limit=math.min(rules.limit,20)
  rules.applications=0
end
local pairs = batch and cjson.decode(batch) or {}
if rules.selfie==nil then rules.selfie=false end
rules.activeDays=rules.activeDays or math.min(4,rules.days)
rules.extension=rules.extension or 3
rules.inviteHours=rules.inviteHours or 24
local admitted=key..':applications:v'..ARGV[8]
local count=redis.call('SCARD',admitted)
local member = 'user:' .. ARGV[3]
local joined = redis.call('SISMEMBER',admitted,member)==1 and redis.call('HEXISTS',key,member)==1
local problem = nil
if batch and ARGV[2] ~= 'read' and ARGV[2] ~= 'leave' then
  problem = '今輪已完成配對'
elseif ARGV[2] == 'save' then
  local nextRules = cjson.decode(ARGV[4])
  if nextRules.revision ~= rules.revision then problem = '設定已更新，請重新載入'
  elseif nextRules.applications>0 and nextRules.applications < count then problem = '上限低過已報名人數'
  elseif count > 0 and (nextRules.selfie~=rules.selfie or nextRules.activeDays~=rules.activeDays or nextRules.extension~=rules.extension or nextRules.inviteHours~=rules.inviteHours or nextRules.minScore ~= rules.minScore or nextRules.minAge ~= rules.minAge or nextRules.maxAge ~= rules.maxAge or nextRules.days ~= rules.days or nextRules.reveal ~= rules.reveal or nextRules.prompts ~= rules.prompts or nextRules.title ~= rules.title) then
    problem = '已有參加者，今期只可改名額或暫停招募'
  else
    nextRules.capacityVersion = 2
    nextRules.revision = rules.revision + 1
    rules = nextRules
    redis.call('HSET',key,'rules',cjson.encode(rules))
  end
elseif ARGV[2]=='join' and joined then
  problem='你已提交今輪問卷。'
elseif (ARGV[2] == 'join' or ARGV[2] == 'carry') and not joined then
  local age = tonumber(ARGV[6])
  local gap = cjson.decode(ARGV[7]).answers.ideal_age_gap
  local carry = ARGV[2] == 'carry'
  if not rules.open or (rules.closeAt>0 and tonumber(ARGV[5])>=rules.closeAt) then
    if not carry then problem = '今輪問卷已截止，多謝你嘅支持。' end
  elseif rules.applications>0 and count>=rules.applications then
    if not carry then problem = '今輪問卷已額滿。' end
  elseif not carry and rules.revision ~= tonumber(ARGV[4]) then problem = '規則已更新，請重新載入'
  elseif not age or age % 1 ~= 0 or age < rules.minAge or age > rules.maxAge then
    if not carry then problem = '你填寫嘅年齡唔符合今輪招募範圍' end
  else
    if not carry and (age+gap[1]<rules.minAge or age+gap[2]>rules.maxAge) then
      problem = '請喺今輪年齡範圍內選擇'
    else
      local old=redis.call('HGET',key,member)
      if old then
        local ok,row=pcall(cjson.decode,old)
        if ok and type(row)=='table' then
          if row.check and row.check.path then redis.call('ZADD',key..':garbage',0,row.check.path) end
          -- Keep previous answers outside the active pool, never move selfie data.
          if row.answers and row.version~=tonumber(ARGV[8]) then
            redis.call('HSET',key..':legacy-answers',member,cjson.encode({answers=row.answers,version=row.version,at=row.at,source=row.source}))
          end
        end
      end
      redis.call('HSET',key,member,ARGV[7])
      redis.call('SADD',admitted,member)
      count = count + 1
      joined = true
    end
  end
elseif ARGV[2] == 'leave' and joined then
  local entry=cjson.decode(redis.call('HGET',key,member))
  if type(entry)=='table' and entry.check and entry.check.path then redis.call('ZADD',key..':garbage',0,entry.check.path) end
  redis.call('HDEL',key,member)
  redis.call('SREM',admitted,member)
  redis.call('HDEL',key..':legacy-answers',member)
  count = count - 1
  joined = false
end
local matched,previousPair = false,false
for _,pair in ipairs(pairs) do
  if pair[1]==member or pair[2]==member then
    previousPair=true
    matched=redis.call('HEXISTS',key,pair[1])==1 and redis.call('HEXISTS',key,pair[2])==1
  end
end
return cjson.encode({rules=rules,count=count,joined=joined,error=problem,matched=matched,previousPair=previousPair,finalized=batch~=false,pairCount=#pairs})
`;

export const source='moon-questionnaire';

const envName = () => process.env.VERCEL_ENV || 'local';
let activeRound = '001';
export let currentRound = activeRound;
export const roundKey = () => 'eros:' + envName() + ':' + activeRound;
const rosterKey = () => 'eros:' + envName() + ':roster:v' + version;
const roundPointer = () => 'eros:' + envName() + ':round';

export async function ensureRound() {
  const saved = await Redis.fromEnv().get(roundPointer());
  activeRound = typeof saved === 'string' && /^\d{3}$/.test(saved) ? saved : '001';
  currentRound = activeRound;
  return activeRound;
}

function parseRoster(row) {
  if (!row) return null;
  if (typeof row === 'string') {
    try { return JSON.parse(row); } catch { return null; }
  }
  return typeof row === 'object' ? row : null;
}

export async function readEnrollment(id) {
  return parseRoster(await Redis.fromEnv().hget(rosterKey(), 'user:' + id));
}

export async function rememberEnrollment(id, record) {
  const previous = await readEnrollment(id);
  await Redis.fromEnv().hset(rosterKey(), {
    ['user:' + id]: {
      ...record,
      enrolled: true,
      skipRound: '',
      at: record.at || previous?.at || Date.now(),
    },
  });
}

export async function skipEnrollmentRound(id) {
  await ensureRound();
  const previous = await readEnrollment(id);
  if (!previous || previous.enrolled === false) return previous;
  if (!currentAnswers(carryRecord(previous))) return previous;
  const next = { ...previous, enrolled: true, skipRound: activeRound };
  await Redis.fromEnv().hset(rosterKey(), { ['user:' + id]: next });
  return next;
}

export async function optOutEnrollment(id) {
  await ensureRound();
  const next = { enrolled: false, skipRound: activeRound, optedOutAt: Date.now() };
  await Redis.fromEnv().hset(rosterKey(), { ['user:' + id]: next });
  return next;
}

// A roster row may move rounds, but must never acquire a new questionnaire version.
export function currentAnswers(record) {
  if(record?.round!==activeRound || record.source!==source || record.version!==version ||
    !Number.isSafeInteger(record.at) || typeof record.displayName!=='string' ||
    !validateDisplayName(record.displayName).ok || record.intro!==true || record.profile!==true ||
    record.research!==true || record.studyVersion!==2) return null;
  const {age,ideal_age_gap:gap,...choices}=record.answers||{};
  if(!Number.isInteger(age)||!Array.isArray(gap)||gap.length!==2||!gap.every(Number.isInteger))return null;
  return parseAnswers(age,{...choices,youngest:age+gap[0],oldest:age+gap[1]});
}

export async function applicationStats(){
  await ensureRound();
  const key=roundKey();
  const rows=await Redis.fromEnv().hgetall(key) || {};
  const records=Object.entries(rows).filter(([k])=>k.startsWith('user:'));
  const registrations=records.map(([,r])=>parseRoster(r)).filter(currentAnswers)
    .map(({displayName,at,submittedAt})=>({displayName,at:submittedAt||at,carried:!!submittedAt && submittedAt!==at}))
    .sort((a,b)=>b.at-a.at);
  const complete=registrations.length;
  return {version,registrations,round:activeRound, environment:process.env.VERCEL_ENV || 'local',complete,excluded:records.length-complete};
}
export async function experiment(action = 'read', id = '', input, age, answers, research=false, intro=false, studyVersion=0, profile=false, channel='unknown',displayName,submittedAt) {
  await ensureRound();
  const key=roundKey();
  const row={round:activeRound,source,version,displayName,submittedAt,answers,research,intro,profile,
    channel:normalizeChannel(channel),studyVersion:research?studyVersion:0,at:Date.now()};
  if ((action==='join'||action==='carry') && (!id || !currentAnswers(row) || answers.age!==age)) {
    return {error:'請重新填寫新版問卷及有效英文名字。'};
  }
  const data = await Redis.fromEnv().eval(script, [key],
    [JSON.stringify(initial), action, id, JSON.stringify(input ?? null), Date.now(), age ?? "", JSON.stringify(row),version]);
  if (!validRules(data.rules,data.finalized)) throw Error('Invalid experiment');
  return data;
}

// Compare the whole closed pool before committing: a withdrawal invalidates the preview.
const commit = `
local key = KEYS[1]
local snapshot = cjson.decode(ARGV[1])
local current = redis.call('HGETALL',key)
if #current ~= #snapshot then return 0 end
for i=1,#snapshot,2 do
  if redis.call('HGET',key,snapshot[i]) ~= snapshot[i+1] then return 0 end
end
if redis.call('HEXISTS',key,'batch')==1 then return 0 end
local volunteers={}
for i=1,#snapshot,2 do
  if snapshot[i]:sub(1,5)=='user:' then
    local row=cjson.decode(snapshot[i+1])
    if type(row)=='table' and row.research==true and row.studyVersion==2 then
      volunteers[snapshot[i]]=row.check and row.check.status=='verified' and 1 or 0
    end
    if type(row)=='table' and row.check then
      if row.check.path then redis.call('ZADD',key..':garbage',0,row.check.path) end
      row.check=nil
      redis.call('HSET',key,snapshot[i],cjson.encode(row))
    end
  end
end
-- Include unopened invitations in the denominator, never store account IDs in study data.
for i,pair in ipairs(cjson.decode(ARGV[2])) do
  local room=key..':pair:'..(i-1)
  redis.call('HSET',room..':ops','created',ARGV[3],'metricV',2)
  redis.call('EXPIRE',room..':ops',7776000)
  local a,b=volunteers[pair[1]],volunteers[pair[2]]
  if a and b then
    redis.call('HSET',room..':study','schema2',ARGV[3],'created',ARGV[3],'verified',math.max(a,b))
    redis.call('EXPIRE',room..':study',7776000)
    redis.call('HSET',room..':progress','study','yes','v2',1,'researchEnd',tonumber(ARGV[3])+7776000000)
  end
end
redis.call('SET',key..':cohort',ARGV[4],'EX',7776000)
redis.call('SET',key..':locked',ARGV[3])
return redis.call('HSETNX',key,'batch',ARGV[2])
`;

function carryRecord(row) {
  return {
    round: activeRound,
    source:row.source,
    version:row.version,
    displayName:row.displayName,
    answers: row.answers,
    research: row.research === true,
    intro: row.intro === true,
    profile: row.profile === true,
    channel: normalizeChannel(row.channel),
    studyVersion: row.research === true && row.studyVersion === 2 ? 2 : 0,
    at: row.submittedAt || row.at,
  };
}

export async function syncEnrollment(id) {
  await ensureRound();
  const db = Redis.fromEnv();
  const key = roundKey();
  const member = 'user:' + id;
  const joinedRaw = await db.hget(key, member);
  let roster = await readEnrollment(id);
  if (joinedRaw && (!roster || roster.enrolled !== false)) {
    const joined = typeof joinedRaw === 'string' ? JSON.parse(joinedRaw) : joinedRaw;
    if (currentAnswers(joined)) {
      await rememberEnrollment(id, carryRecord(joined));
      roster = await readEnrollment(id);
    }
  }
  const state = await experiment('read', id);
  const enrolled = roster?.enrolled === true && !!currentAnswers(carryRecord(roster));
  const skipThisRound = enrolled && roster.skipRound === activeRound;
  if (!enrolled || skipThisRound || state.joined || state.finalized) {
    return { ...state, enrolled, skipThisRound };
  }
  const record = carryRecord(roster);
  const answers = currentAnswers(record);
  if (!answers) return { ...state, enrolled: false, skipThisRound: false };
  const carried = await experiment('carry', id, state.rules.revision, answers.age, answers, record.research, record.intro, record.studyVersion, record.profile, record.channel, record.displayName, record.at);
  return { ...carried, enrolled: true, skipThisRound: false };
}

export async function syncAllStanding() {
  await ensureRound();
  const db = Redis.fromEnv();
  const key = roundKey();
  const rows = await db.hgetall(key) || {};
  for (const [member, raw] of Object.entries(rows)) {
    if (!member.startsWith('user:')) continue;
    let row = raw;
    if (typeof raw === 'string') {
      try { row = JSON.parse(raw); } catch { continue; }
    }
    if (!currentAnswers(row)) continue;
    const roster = await readEnrollment(member.slice(5));
    if (!roster || roster.enrolled !== false) {
      await rememberEnrollment(member.slice(5), carryRecord(row));
    }
  }
  const rosterRows = await db.hgetall(rosterKey()) || {};
  const standing = Object.entries(rosterRows)
    .map(([member, raw]) => [member, parseRoster(raw)])
    .filter(([, row]) => row?.enrolled === true && row.skipRound !== activeRound && currentAnswers(carryRecord(row)))
    .sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  for (const [member] of standing) await syncEnrollment(member.slice(5));
}

async function roundStillOpen(db, key) {
  const pairs = await db.hget(key, 'batch');
  if (!Array.isArray(pairs) || !pairs.length) return false;
  for (let i = 0; i < pairs.length; i++) {
    const room = key + ':pair:' + i;
    if (await db.get(room) === 'ended') continue;
    const ended = await db.hget(room + ':progress', 'ended');
    if (ended) continue;
    return true;
  }
  return false;
}

export async function startNextRound() {
  await ensureRound();
  const db = Redis.fromEnv();
  const key = roundKey();
  const state = await experiment();
  if (!state.finalized) return { error: '今期配對完成後先可以開始下一期' };
  if (await roundStillOpen(db, key)) return { error: '仲有未結束嘅配對，完成後先可以開始下一期' };
  await syncAllStanding();
  const next = String(Number(activeRound) + 1).padStart(3, '0');
  await db.set('eros:' + envName() + ':prev-round', activeRound);
  await db.set(roundPointer(), next);
  activeRound = next;
  currentRound = next;
  const fresh = { ...initial, revision: 0, open: false, capacityVersion: 2 };
  await db.hset(roundKey(), { rules: JSON.stringify(fresh) });
  return experiment();
}

export async function batchMatch(revision, confirmation) {
  await syncAllStanding();
  const db=Redis.fromEnv(), key=roundKey();
  const state=await experiment();
  if(state.rules.open || state.finalized || revision!==state.rules.revision)
    return {error:'請先停止招募、儲存設定並重新載入'};
  const raw=await db.eval("return cjson.encode(redis.call('HGETALL',KEYS[1]))",[key],[]);
  if(!Array.isArray(raw) || !raw.length) return {error:'未有報名'};
  const snapshot={},entries={},verified=new Set();
  for(let i=0;i<raw.length;i+=2) snapshot[raw[i]]=raw[i+1];
  if(snapshot.batch || !snapshot.rules || JSON.parse(snapshot.rules).revision!==revision)
    return {error:'設定已更新，請重新載入'};
  for(const [id,value] of Object.entries(snapshot)){
    if(id.startsWith('user:')) {
      const row=JSON.parse(value);
      const answers=currentAnswers(row);
      if(state.rules.selfie && row?.check?.status==='verified') verified.add(id);
      if(answers) entries[id]=answers;
    }
  }
  const blocked=new Set(await db.smembers(key+':blocked'));
  const pairs=selectPairs(entries,state.rules,verified,blocked);
  const {createHash}=await import('node:crypto');
  const stamp=createHash('sha256').update(JSON.stringify(Object.entries(snapshot).sort(([a],[b])=>a.localeCompare(b)))).digest('hex');
  if(!confirmation) return {preview:pairs.length,eligible:Object.keys(entries).length,stamp};
  if(!pairs.length || stamp!==confirmation || !await db.eval(commit,[key],[JSON.stringify(raw),JSON.stringify(pairs),Date.now(),Object.keys(entries).length]))
    return {error:'名單已改變或未有合適配對，請重新預覽'};
  return experiment();
}
