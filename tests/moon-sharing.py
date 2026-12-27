"""Run locally with fakeredis[lua]. No network access or personal data."""
from pathlib import Path
import json
import fakeredis

db = fakeredis.FakeRedis()
source = (Path(__file__).resolve().parents[1] / 'src/lib/eros-room.js').read_text(encoding='utf8')
script = source.split("export const chatScript=`",1)[1].split("`;",1)[0]
root, room = 'isolated', 'isolated:pair:0'
def row(style):
    return json.dumps({'answers':{'interests':'睇戲','social_energy':style,
        'age':30,'identity':'private','expense_splitting':'private','chat_window':'private'}})
db.hset(root,mapping={'user:a':row('偏靜'),'user:b':row('鍾意熱鬧'),'rules':'{"prompts":true}'})
def act(side,action='read',text=''):
    return json.loads(db.eval(script,2,root,room,side,action,'user:a','user:b',1700000000000,'',text,0,'',0,0))

assert act('a','compare','yes')['denied']
assert act('a','accept')['status']=='waiting'
assert act('b','accept')['status']=='active'
assert not act('a')['sharing']
assert act('a','compare','invalid')['denied']
one=act('a','compare','yes')
assert one['sharing'] and not one['both']
assert 'social_energy' not in one['answers'][1]
assert 'social_energy' not in act('b')['answers'][0]
assert act('b','compare','yes')['both']
both=act('a')
assert [a['social_energy'] for a in both['answers']]==['偏靜','鍾意熱鬧']
assert 'private' not in json.dumps(both)
assert not act('b','compare','no')['both']
assert 'social_energy' not in act('a')['answers'][1]
assert act('b','leave')['status']=='ended'
assert 'answers' not in act('a')
assert not db.exists(room+':progress')
print('Offline share: invitation, opt-in, mutual reveal, withdrawal, private fields and exit passed')
