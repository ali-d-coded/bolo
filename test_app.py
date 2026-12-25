"""Run: python test_app.py  (fake Sarvam client, spends no credits)."""
import json
from types import SimpleNamespace as N

from fastapi.testclient import TestClient

import main

SCENE = {"title": "Job interview", "partner": "an interviewer", "goal": "get the job"}
calls = {"heard": "I am wanting job", "fail": None, "broken": 0}


def chat(**kw):
    if calls["fail"] == "chat":
        raise RuntimeError("down")
    if calls["broken"]:
        calls["broken"] -= 1
        return N(choices=[N(message=N(content='{"good": "cut off'))])
    fields = ("title", "partner", "goal", "local_title", "local_partner", "local_goal", "good", "fix", "better", "reply", "summary", "practise")
    values = {"clarity": 130, "grammar": 50, "politeness": 80, "mistakes": ["a", "b", "c", "d"]}
    content = json.dumps({**{f: f for f in fields}, **values})
    return N(choices=[N(message=N(content=content))])


def tts(**kw):
    if calls["fail"] == "tts":
        raise RuntimeError("no voice")
    return N(audios=["QUJD"])


main.sarvam = lambda: N(
    chat=N(completions_v2=chat),
    text_to_speech=N(convert=tts),
    speech_to_text=N(transcribe=lambda **kw: N(transcript=calls["heard"])),
)
client = TestClient(main.app)


def turn(history=(), clip=b"audio", scene=SCENE):
    session = json.dumps({"scene": scene, "history": list(history)})
    return client.post("/api/turn", files={"audio": ("a.webm", clip, "audio/webm;codecs=opus")}, data={"session": session})


assert client.get("/").status_code == 200
assert client.post("/api/start", json={"scene": SCENE}).json()["audio"] == "QUJD"
assert client.post("/api/scene", json={"description": "my landlord keeps my deposit"}).status_code == 200

first = turn().json()
assert first["heard"] == calls["heard"] and first["done"] is False
answered = [{"who": "you", "text": "x"}] * (main.ROUNDS - 1)
assert turn(answered).json()["done"] is True

assert turn(clip=b"").status_code == 422
assert turn(clip=b"x" * (main.MAX_AUDIO_BYTES + 1)).status_code == 413
assert turn(scene={**SCENE, "goal": "g" * 400}).status_code == 422
calls["heard"] = "  "
assert turn().status_code == 422
calls["heard"] = "hello"

calls["fail"] = "tts"
assert turn().json()["audio"] is None
calls["fail"] = "chat"
assert turn().status_code == 502
calls["fail"] = None
calls["broken"] = 1
assert turn().status_code == 200
calls["broken"] = 2
assert turn().status_code == 502
for bad, latin in (("x" * 500, ()), ("\u0928\u092e\u0938\u094d\u0924\u0947", ("reply",))):
    try:
        main.checked({"reply": bad}, main.obj(reply=main.TEXT), latin)
        raise SystemExit("bad reply accepted")
    except ValueError:
        pass

scores = client.post("/api/report", json={"scene": SCENE, "history": answered}).json()
assert scores["clarity"] == 100 and len(scores["mistakes"]) == 3
assert client.post("/api/report", json={"scene": SCENE}).status_code == 422

# every piece of page text is listed and translated into every language
import re
from pathlib import Path

static = Path(__file__).parent / "static"
read = lambda name: (static / name).read_text(encoding="utf-8")
strings, translations = json.loads(read("strings.json")), json.loads(read("i18n.json"))
assert set(re.findall(r'data-i18n(?:-placeholder|-label)?="([^"]+)"', read("index.html"))) <= set(strings)
assert set(re.findall(r'say\([^\n]*?, "([^"]+)"', read("app.js"))) <= set(strings)
assert set(re.findall(r'HTTPException\(\d+, "([^"]+)"', Path(main.__file__).read_text(encoding="utf-8"))) <= set(strings)
assert len(translations) == 22
for code in translations:
    assert all(translations[code].get(text) for text in strings), code

# the situation can be spoken instead of typed
spoken = client.post("/api/transcribe", files={"audio": ("a.webm", b"x", "audio/webm")})
assert spoken.status_code == 200 and spoken.json()["text"], spoken.text
assert client.post("/api/transcribe", files={"audio": ("a.webm", b"", "audio/webm")}).status_code == 422

main.usage["*"] = main.TOTAL_DAILY
assert client.post("/api/start", json={"scene": SCENE}).status_code == 429
print("all tests passed")
