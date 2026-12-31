"""Synthetic, offline Lua checks. No live database, accounts or message samples."""
import json
from pathlib import Path
import fakeredis

src=(Path(__file__).resolve().parents[1]/'src/lib/eros-room.js').read_text(encoding='utf8')
script=src.split('export const chatScript=`',1)[1].split('`;',1)[0]
root,room,study='test','test:pair:1','test:pair:1:study'
hour=3600000
day=24*hour
start=now=20400*day
db=fakeredis.FakeRedis()
secret='NOT_A_RESEARCH_FIELD'
def reset(opt=True,version=2):
    global now
    db.flushdb()
    now=start
    db.hset(root,mapping={'rules':'{"days":1,"activeDays":1,"reveal":true,"prompts":true}',
        'user:a':json.dumps(dict(research=True,studyVersion=2,answers={})),
        'user:b':json.dumps(dict(research=opt,studyVersion=version,answers={}))})
def act(side,action='read',id='',text='',prompt=0,test=False):
    return json.loads(db.eval(script,2,root,room,side,action,
        '' if test else 'user:a','' if test else 'user:b',now,id,text,0,'event',prompt,0,'report'))
def accept(test=False):
    act('a','accept',test=test)
    return act('b','accept',test=test)
def summary():return json.loads(db.hget(study,'summary'))
for opt,version,test in [(False,2,False),(True,0,False),(True,2,True)]:
    reset(opt,version)
    assert not accept(test)['journey']['study']
    act('a','send','id',secret,test=test)
    assert act('b','feature','topicOpen',test=test)['denied']
    assert not db.exists(study)
reset()
assert accept()['journey']['study']
assert act('b','feature',secret)['denied']
act('a','send','id',secret,1)
act('a','send','id',secret,1)
now+=60001
act('b','send','other',secret)
assert db.hexists(study,'promptReply') and db.hexists(study,'reportSend')
assert summary()['gap2']==1
assert json.loads(db.hget(study,'d1'))==dict(first='a',a=1,b=1,turns=1)
now+=7*hour
act('a','feature','dailyOpen')
act('b','feature','reportOpen')
stamp=str((now+8*hour)//day)
for side in ['a','a','b']:act(side,'daily',stamp,secret)
for side in ['a','b']:act(side,'compare',text='yes')
assert db.hexists(study,'shared')
assert int(db.hget(study,'startedQuestions'))==int(db.hget(study,'completedQuestions'))==1
act('a','send','id3',secret)
act('b','send','id4',secret)
assert summary()['attempts']==summary()['recovered']==1
now+=day
assert act('a')['journey']['stage']=='before'
act('a','survey','before','451')
act('a','photo','private-photo-a')
act('b','photo','private-photo-b')
assert summary()['pre48']==4
act('a','send','id5',secret)
act('b','send','id6',secret)
assert summary()['post24a']==summary()['post48b']==1
now+=2*day
act('a','survey','after','345')
assert act('b','exitReason','r2')['denied']
assert act('a','leave')['askExit']
assert not db.exists(room+':chat')
assert act('b','exitReason','r1')['denied']
assert act('a','exitReason',secret)['denied']
act('a','exitReason','r2')
act('a','exitReason','r5')
assert db.hget(study,'reason')==b'r2'
assert 0<db.ttl(study)<=87*86400
for v in [secret,'private-photo','user:a','id3','id4']:
    assert v not in str(db.hgetall(study))
act('b','withdrawStudy')
assert not db.exists(study)
reset()
accept()
act('b','withdrawStudy')
act('a','send','test',secret)
assert not db.exists(study)
reset()
accept()
now+=91*day
act('a','send','test',secret)
assert not db.exists(study)
print('Study consent, dedup, recovery, privacy, exit, retention and withdrawal passed')

# A closed batch is the denominator even before anyone opens the invitation.
store=(Path(__file__).resolve().parents[1]/'src/lib/eros-store.js').read_text(encoding='utf8')
commit=store.split('const commit = `',1)[1].split('`;',1)[0]
reset()
room=root+':pair:0'
study=room+':study'
db.hset(root,'rules','{"days":7,"activeDays":4,"prompts":true,"reveal":true}')
db.hset(root,'user:c','{}')
db.hset(root,'user:d','{}')
snap=[v.decode() for items in db.hgetall(root).items() for v in items]
assert db.eval(commit,1,root,json.dumps(snap),json.dumps([['user:a','user:b'],['user:c','user:d']]),now,4)
assert db.get(root+':cohort')==b'4' and db.exists(study) and not db.exists(root+':pair:1:study')
assert db.exists(room+':ops') and db.exists(root+':pair:1:ops')
assert db.hget(room+':ops','metricV')==b'2'
assert not db.hexists(study,'opened')
accept()
assert db.hexists(study,'opened')
act('a','send','a',secret)
act('b','send','b',secret)
now+=2*day
assert act('a')['journey']['stage']=='third'
assert act('a','survey','third',secret)['denied']
act('a','survey','third','4523')
act('b','survey','third','skip')
assert db.hget(study,'thirda')==b'4523'
assert db.hget(study,'thirdb')==b'skip'
act('a','withdrawStudy')
assert not db.exists(study)
print('Locked cohort, unopened invitations, optional preference and skip passed')
