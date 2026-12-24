# Bolo: say it here first

Rehearse a real conversation out loud before you have it: a job interview, a viva, a doctor visit, or any situation you describe. Your partner speaks, you answer, and a coach corrects you in your own language. After up to 5 answers you get a report.

## Sarvam products used

| Product | Model | Job |
|---|---|---|
| Saaras | `saaras:v4` | Turns your speech into text |
| Sarvam 105B | `sarvam-105b` | Plays the partner, coaches you, writes the report |
| Bulbul | `bulbul:v4-flash` | Speaks the partner's lines |

## Run it (Windows PowerShell)

You need Python 3.12 and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:SARVAM_API_KEY = "your-key"
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

Open <http://localhost:8000> and allow the microphone.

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
- This is practice only, not medical, legal or financial advice.
- To protect credits, a day allows 600 requests in total and 100 per visitor. The counts reset when the server restarts. Change `TOTAL_DAILY` and `PER_VISITOR_DAILY` in `main.py`.
- Recordings go to Sarvam to be processed. The app does not store them. Only your best scores are kept, in your own browser.
