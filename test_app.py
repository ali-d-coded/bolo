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
calls["broken"] = 4  # both of a turn's calls, twice each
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

# the report only corrects what the learner said
history = [main.Line(who="partner", text="Tell me more"), main.Line(who="you", text="I am go to market.")]
items = ["I am go -> I went", "Tell me more -> Tell me", "market -> market"]
assert main.own_mistakes(items, history) == ["I am go -> I went"]
assert client.post("/api/translate", json={"text": "hi", "source": "en-IN", "target": "en-IN"}).json() == {"text": "hi"}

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
for code in (c for c in main.LANGUAGES if c != "en-IN"):  # other site languages fall back to English
    assert all(translations[code].get(text) for text in strings), code

# one spoken request becomes the practice choices; anything unknown is dropped
reply = {"situation": "job interview", "practice": "English", "explain": "Malayalam", "difficulty": "Tough", "start": "yes", "unsupported": ""}
fake = N(chat=N(completions_v2=lambda **kw: N(choices=[N(message=N(content=json.dumps(reply)))])))
assert main.understand(fake, "x") == {"situation": "job interview", "practice": "en-IN", "help": "ml-IN", "level": "tough", "start": True, "unsupported": False}
reply.update(practice="Klingon", explain="", difficulty="insane", start="no", unsupported="Klingon")
assert main.understand(fake, "x") == {"situation": "job interview", "practice": None, "help": None, "level": None, "start": False, "unsupported": True}
assert client.post("/api/command", files={"audio": ("a.webm", b"", "audio/webm")}).status_code == 422

# document upload, translation and the goal check
from types import SimpleNamespace as NS

pdf = {"file": ("cv.pdf", b"%PDF", "application/pdf")}
block = NS(text="Skills: Python")
extra = NS(
    doc_ai=NS(parse=lambda **kw: NS(job_id="j"), get_status=lambda job: NS(status="completed"),
              get_results=lambda job: NS(documents=[NS(pages=[NS(blocks=[block])])])),
    text=NS(translate=lambda **kw: NS(translated_text="translated")),
    decisions=NS(create=lambda **kw: NS(answers={"goal": NS(noul=0.724)})),
    chat=NS(completions_v2=lambda **kw: NS(choices=[NS(message=NS(content=json.dumps(
        {name: name for name in ("title", "partner", "goal", "local_title", "local_partner", "local_goal", "notes")})))])),
)
assert main.read_document(extra, "cv.pdf", b"%PDF", "application/pdf", "en-IN") == "Skills: Python"
assert main.goal_chance(extra, "get hired", []) == 72 and main.goal_chance(NS(), "get hired", []) is None
fake_sarvam, main.sarvam = main.sarvam, lambda: extra
assert client.post("/api/document", files=pdf).json()["notes"] == "notes"
assert client.post("/api/document", files={"file": ("a.exe", b"x", "application/octet-stream")}).status_code == 422
assert client.post("/api/translate", json={"text": "hi", "source": "en-IN", "target": "ml-IN"}).json() == {"text": "translated"}
# panel follow-up and own-voice playback
asked = {}
extra.chat = NS(completions_v2=lambda **kw: asked.update(kw) or NS(choices=[NS(message=NS(content="**Why?**"))]))
extra.text_to_speech = NS(convert=lambda **kw: NS(audios=[kw["speaker"]]))
extra.voice_cloning = NS(convert=lambda **kw: NS(audio_b64="mine", audio=None))
said = {"scene": SCENE, "history": [{"who": "partner", "text": "Hi"}, {"who": "you", "text": "Hello"}]}
assert client.post("/api/followup", json=said).json() == {"reply": "Why?", "audio": main.PANEL_VOICES["en-IN"]} and asked["model"] == "gemma4"
assert client.post("/api/followup", json={"scene": SCENE, "history": []}).status_code == 422
assert set(main.PANEL_VOICES) == set(main.LANGUAGES)
wav = {"audio": ("me.wav", b"RIFF", "audio/wav")}
assert client.post("/api/my-voice", files=wav, data={"text": "Hi", "language": "en-IN"}).json() == {"audio": "mine"}
assert client.post("/api/my-voice", files=wav, data={"text": "x" * 601}).status_code == 422
main.sarvam = fake_sarvam
assert "Skills" in main.role(main.Settings(scene={**SCENE, "notes": "Skills: Python"}))

# each visitor is counted by the address the proxy added, not one they typed
main.usage.clear()
client.post("/api/start", json={"scene": SCENE}, headers={"x-forwarded-for": "6.6.6.6, 1.2.3.4"})
client.post("/api/start", json={"scene": SCENE})
assert "1.2.3.4" in main.usage and "" not in main.usage and "6.6.6.6" not in main.usage
main.usage["*"] = main.TOTAL_DAILY
assert client.post("/api/start", json={"scene": SCENE}).status_code == 429
print("all tests passed")
