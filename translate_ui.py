"""Translate the website text once with Sarvam Translate. Only missing strings are sent.

Run after editing static/strings.json:  python translate_ui.py   (needs SARVAM_API_KEY)
"""
import json
import os
import time
from pathlib import Path

from sarvamai import SarvamAI

STATIC = Path(__file__).parent / "static"
LANGUAGES = (
    "hi-IN ml-IN ta-IN te-IN kn-IN bn-IN mr-IN gu-IN pa-IN od-IN as-IN ur-IN "
    "ne-IN kok-IN mai-IN doi-IN sa-IN ks-IN sd-IN sat-IN mni-IN brx-IN"
).split()


def translate(client, text, language):
    for attempt in range(5):
        try:
            return client.text.translate(
                input=text, source_language_code="en-IN", target_language_code=language, model="sarvam-translate:v1"
            ).translated_text.strip()
        except Exception as error:
            if getattr(error, "status_code", None) != 429 or attempt == 4:
                raise
            time.sleep(20)  # per-minute rate limit


def groups(strings, limit=1500):
    """Pack strings into newline-joined requests, which the API limits to 2000 characters."""
    group = []
    for text in strings:
        if group and len("\n".join([*group, text])) > limit:
            yield group
            group = []
        group.append(text)
    if group:
        yield group


def tidy(english, text):
    """The model often adds a full stop to short labels."""
    return text if english.endswith((".", "?", "!", "…")) else text.rstrip(".।۔᱾꯫ ")


def translate_all(client, strings, language):
    result = {}
    for group in groups(strings):
        lines = [line.strip() for line in translate(client, "\n".join(group), language).splitlines() if line.strip()]
        if len(lines) != len(group):  # lines were merged or split: do this group one string at a time
            lines = [translate(client, text, language) for text in group]
        result.update(zip(group, lines))
    return result


def main():
    client = SarvamAI(api_subscription_key=os.environ["SARVAM_API_KEY"])
    strings = json.loads((STATIC / "strings.json").read_text(encoding="utf-8"))
    path = STATIC / "i18n.json"
    done = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    for language in LANGUAGES:
        old = done.get(language, {})
        new = translate_all(client, [s for s in strings if not old.get(s)], language)
        done[language] = {s: tidy(s, old.get(s) or new[s]) for s in strings}
        path.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
        print("translated", language, flush=True)


if __name__ == "__main__":
    main()
