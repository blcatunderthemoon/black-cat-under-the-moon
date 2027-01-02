import {randomUUID,randomInt} from 'node:crypto';
import {Redis} from '@upstash/redis';
import {questionnaireVersion} from './eros-questions.js';
import {roundKey, ensureRound,currentAnswers} from './eros-store.js';

const poses=['舉起兩隻手指','舉起三隻手指','一隻手輕觸耳仔','手掌放喺面旁邊'];
const script=`
local key=KEYS[1]
local member,action,id,path=ARGV[1],ARGV[2],ARGV[3],ARGV[4]
local now=tonumber(ARGV[5])
local entry=redis.call('HGET',key,member)
local rules=cjson.decode(redis.call('HGET',key,'rules') or '{}')
if not entry or not rules.selfie or redis.call('HEXISTS',key,'batch')==1 then return 'invalid' end
local row=cjson.decode(entry)
if type(row)~='table' or row.version~=${questionnaireVersion} or not row.answers then return 'invalid' end
local check=row.check or {}
local function discard()
  if check.path then redis.call('ZADD',key..':garbage',0,check.path) end
  check={}
end
if check.expires and now>=check.expires then discard() end
if action=='challenge' then
  if not rules.open or ((rules.closeAt or 0)>0 and now>=rules.closeAt) then return 'invalid' end
  discard()
  check={id=ARGV[6],pose=ARGV[7],expires=now+180000,status='challenge'}
elseif action=='cancel' then discard()
elseif action=='submit' then
  if not rules.open or ((rules.closeAt or 0)>0 and now>=rules.closeAt) or check.id~=id or check.status~='challenge' then return 'invalid' end
  check={id=ARGV[6],pose=check.pose,path=path,status='pending',expires=now+86400000}
  redis.call('ZADD',key..':garbage',check.expires,path)
elseif action=='approve' or action=='reject' then
  if check.id~=id or check.status~='pending' then return 'invalid' end
  discard()
  check={status=action=='approve' and 'verified' or 'rejected'}
elseif action=='image' then
  if check.id~=id or check.status~='pending' then return 'invalid' end
  return cjson.encode({path=check.path})
end
if not check.status then row.check=nil else row.check=check end
if action~='read' or (not check.status and entry:find('"check"')) then
  redis.call('HSET',key,member,cjson.encode(row))
end
return cjson.encode({status=check.status or 'none',pose=check.pose,id=check.status=='challenge' and check.id or nil})
`;
export async function verification(member,action,id='',path=''){
  await ensureRound();
  return Redis.fromEnv().eval(script,[roundKey()],[member,action,id,path,Date.now(),randomUUID(),poses[randomInt(poses.length)]]);
}
export async function pendingChecks(){
  await ensureRound();
  const rows=await Redis.fromEnv().hgetall(roundKey()) || {};
  if(rows.batch) return [];
  return Object.entries(rows).flatMap(([member,row])=>{
    const c=row?.check;
    return member.startsWith('user:') && currentAnswers(row) && c?.status==='pending' && c.expires>Date.now() ?
      [{member,id:c.id,pose:c.pose,expires:c.expires}]:[];
  });
}
