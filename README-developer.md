# Bolo: developer notes

## Run it (Windows PowerShell)

You need Python 3.12 and a [Sarvam API key](https://indus.sarvam.ai/key-management).

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:SARVAM_API_KEY = "your-key"
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

Open <http://localhost:8000> and allow the microphone. If the key is already saved in your Windows environment variables, skip the `$env:` line.

## Change the website text

The page text in every language is saved in `static/i18n.json`, so showing it calls no model. To add new text, list it in `static/strings.json` and add it under each language in `static/i18n.json`. The translations are machine made and have not been checked by native speakers.

## Test

The tests use a fake Sarvam client, so they spend no credits.

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe test_app.py
```

## Put it online with Docker

Put `SARVAM_API_KEY=your-key` in a `.env` file next to `docker-compose.yml`, run `docker compose up -d --build`, and point an HTTPS reverse proxy at port 3003.

## Put it online (Render)

| Setting | Value |
|---|---|
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Environment variable | `SARVAM_API_KEY` = your key |
| Environment variable | `PYTHON_VERSION` = `3.12.10` |

The microphone works only on `https` or `localhost`.

## Usage limit

A day allows 600 requests in total and 100 per visitor, to protect your credits. The counts reset when the server restarts. Change `TOTAL_DAILY` and `PER_VISITOR_DAILY` in `main.py`.
