"""Offline integration test. Requires fakeredis[lua]. Never opens a network connection."""
import json
from pathlib import Path
import fakeredis

source = (Path(__file__).resolve().parents[1] / "src/lib/eros-room.js").read_text(encoding="utf8")
script = source.split("export const chatScript=`", 1)[1].split("`;", 1)[0]
db = fakeredis.FakeRedis()
root, room = "qa", "qa:pair:0"
db.hset(root, mapping={"user:a": "{}", "user:b": "{}", "rules": "{}"})
db.hset(room+":consent", mapping={"a":1, "b":1})

def act(action="read", after=0, before=0, ident="", side="a"):
    return json.loads(db.eval(script, 2, root, room, side, action, "user:a", "user:b",
                              1700000000000, ident, "合成測試", after, "test-report", 0, before))

def seqs(result):
    return [json.loads(row)["seq"] for row in result["messages"]]

# Emulate a previous 1,000-message list whose earliest sequences were trimmed.
log = room+":chat"
db.rpush(log, *(json.dumps(dict(seq=n, text=str(n), side="b")) for n in range(201,1201)))
db.set(room+":seq",1200)
assert seqs(act("send", after=1200, ident="q")) == [1201]
assert db.llen(log)==1001 and 1209500 < db.ttl(log) <= 1209600
assert seqs(act("send", after=1201, ident="q"))==[]
assert seqs(act(after=1202))==[]
assert seqs(act(after=900))==list(range(1152,1202))
assert seqs(act(after=1198))==[1199,1200,1201]
page = act()
assert page["firstSeq"]==201
all_rows=seqs(page)
while all_rows[0]>201:
    chunk=seqs(act(before=all_rows[0]))
    assert 0<len(chunk)<=50
    all_rows=chunk+all_rows
assert all_rows==list(range(201,1202))
assert not seqs(act(before=201))
assert act("report", ident="200")["denied"]
act("report", ident="201")
assert json.loads(db.get(root+":report:test-report"))["evidence"]=="201"
db.expire(log,0)
assert not seqs(act())
assert seqs(act("send", ident="next"))==[1202]
assert act()["firstSeq"]==1202
assert act("block")["status"]=="ended"
assert not db.exists(log)
assert act(before=1203,side="b")["status"]=="ended"
print("Offline Lua passed: 1001 records, all pages, gaps, dedup, evidence, expiration and block")
