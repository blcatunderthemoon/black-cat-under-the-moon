"""Run locally with fakeredis[lua]. No user accounts, HTTP calls or external Redis."""
import json
from pathlib import Path
import fakeredis

source = (Path(__file__).resolve().parents[1] / 'src/lib/eros-room.js').read_text(encoding='utf8')
script = source.split("export const chatScript=`",1)[1].split("`;",1)[0]
root,room='qa','qa:pair:0'
db=fakeredis.FakeRedis()
db.hset(root,mapping={'user:a':'{}','user:b':'{}','rules':'{"prompts":true}'})
day=86400000
date=20700
now=date*day-28800000+3600000

def act(side,action='read',answer='',stamp=None):
    raw=db.eval(script,2,root,room,side,action,'user:a','user:b',now,
                str(date if stamp is None else stamp),answer,0,'event',0,0)
    return json.loads(raw)

def submit(side,text,stamp=None):
    return act(side,'daily',text,stamp)

assert submit('a','secret')['denied']
act('a','accept')
assert submit('a','secret')['denied']
act('b','accept')
initial=act('b')['daily']
assert initial==[{'date':date,'index':0}]
assert submit('a','')['denied']
assert submit('a','secret',date+1)['denied']
assert submit('a','secret')['daily'][0]['mine']=='secret'
assert submit('a','secret')['daily'][0]['mine']=='secret'
assert submit('a','changed')['denied']
waiting=act('b')
assert waiting['daily']==[dict(initial[0],partnerReady=True)] and 'secret' not in json.dumps(waiting)
key=room+':daily:'+str(date)
assert 82790<=db.ttl(key)<=82800
assert submit('b','reply')['daily'][0]==dict(mine='reply',theirs='secret',index=0,date=date)
assert act('a')['daily'][0]['theirs']=='reply'
assert submit('b','changed')['denied']
assert 601190<=db.ttl(key)<=601200
assert not db.exists(room+':chat',room+':seq')
assert act('a')['journey']['start']==0 and act('a')['journey']['mutual']==0
now=(date+1)*day-28800000
assert submit('a','late',date)['denied']
date+=1
assert act('b')['daily'][1]['mine']=='reply'
assert act('a')['daily'][0]==dict(date=date,index=1)
submit('b','private')
assert act('a')['daily'][0]['partnerReady'] is True
assert 'private' not in json.dumps(act('a'))
date+=1
now+=day
assert 'private' not in json.dumps(act('a'))
assert 'private' not in json.dumps(act('b'))
db.hset(root,'rules','{"prompts":false}')
assert 'daily' not in act('a') and submit('a','hidden')['denied']
db.hset(root,'rules','{"prompts":true}')
act('a','block')
assert not db.keys(room+':daily:*')
assert 'daily' not in act('b')
print('Daily: mutual reveal, single submission, partner notification, no chat progress, midnight, TTL, opt-out and block passed')
