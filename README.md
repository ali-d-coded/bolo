# Bolo

Rehearse a real conversation out loud before you have it: a job interview, a viva, a doctor visit, or any situation you describe. Your partner speaks, you answer, and a coach corrects you in your own language. After up to 5 answers you get a report.

The website asks for your language on the first visit and can be switched from the top bar: English and 22 Indian languages. You can practise speaking, and get mistakes explained, in 11 of them.

## Sarvam products used

| Product | Model | Job |
|---|---|---|
| Saaras | `saaras:v4` | Turns your speech into text |
| Sarvam 105B | `sarvam-105b` | Plays the partner, coaches you, writes the report |
| Bulbul | `bulbul:v4-flash` | Speaks the partner's lines |
| Sarvam Translate | `sarvam-translate:v1` | Translates the website text ([translate_ui.py](translate_ui.py)) |

## Run it (Windows PowerShell)

You need Python 3.12 and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:SARVAM_API_KEY = "your-key"
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

Open <http://localhost:8000> and allow the microphone.

## Change the website text

All page text is listed in `static/strings.json`. After editing it, run `python translate_ui.py` with your key set; only new strings are sent to Sarvam.

## Test

The tests use a fake Sarvam client, so they spend no credits.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe test_app.py
```

## Put it online (Render)

Create a **Web Service** from the GitHub repo with these settings:

| Setting | Value |
|---|---|
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Environment variable | `SARVAM_API_KEY` = your key |
| Environment variable | `PYTHON_VERSION` = `3.12.10` |

The microphone works only on `https` or `localhost`.

## Limits

- Each answer is under 30 seconds.
- The coach reads the transcript, so it judges words and grammar, not accent.
- The translations are machine made and have not been checked by native speakers.
- This is practice only, not medical, legal or financial advice.
- To protect credits, a day allows 600 requests in total and 100 per visitor. The counts reset when the server restarts. Change `TOTAL_DAILY` and `PER_VISITOR_DAILY` in `main.py`.
- Recordings go to Sarvam to be processed. The app does not store them. Only your best scores are kept, in your own browser.
