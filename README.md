# Bolo

Rehearse a real conversation out loud before you have it. Your partner speaks, you answer, and a coach corrects you in your own language.

**[Try Bolo](https://bolo.aliafthab.me)** | **[Watch the demo video](https://bolo.aliafthab.me/static/demo.mp4)** (under 2 minutes)

## Features

- **Any situation.** Job interview, college interview, viva, doctor visit, bank, angry customer, asking for a raise, airport immigration, or one you describe yourself.
- **Set up by speaking.** Tap the floating mic and say it all in one go, in your own language: "a job interview, practise in English, explain in Malayalam, make it tough, start".
- **Practise from your document.** Upload a résumé or letter (PDF or photo) and the partner asks about it.
- **Stuck on a line?** Show your partner's words in your own language.
- **Panel practice.** A second person can join with a tough follow-up question.
- **Hear it in your own voice.** The corrected sentence is spoken back in a copy of your voice.
- **Did you get there?** The report estimates the chance you reached your goal.
- **A partner that talks back.** It asks questions aloud and reacts to what you say. Choose Easy, Medium or Hard.
- **Coaching after every answer.** What you did well, what to fix, and a better way to say it.
- **A final report.** Scores for clarity, grammar and politeness, your main mistakes and what to practise next.
- **Your language.** The website can be read in English and 22 Indian languages. You can practise speaking, and get explanations, in 11 of them.

## How to use it

1. Choose your website language on the first visit. You can change it later from the top bar.
2. Pick a ready-made situation or type your own, then choose the language to practise, the language for explanations and the difficulty.
3. Or tap the floating mic and say all of it. Say "start" to begin straight away.
4. Listen to your partner. Tap the mic, answer, and tap again. Allow the microphone when your browser asks.
5. Read the correction and answer the next question. There are up to 5.
6. Tap **See my report**, then try again to beat your best score.

## Set it up

See [README-developer.md](README-developer.md) to run, test and deploy it.

## Built with Sarvam

| Model | Job |
|---|---|
| Saaras `saaras:v4` | Turns your speech into text |
| Sarvam 105B `sarvam-105b` | Plays the partner, coaches you and writes the report |
| Bulbul `bulbul:v4-flash` | Speaks the partner's lines |
| Document AI | Reads your uploaded résumé or document |
| Sarvam Translate `sarvam-translate:v1` | Shows the partner's line in your language |
| Sarvam Prism `sarvam-prism` | Estimates whether you reached your goal |
| Dictate | Writes down your spoken setup |
| Token Factory `gemma4` | Plays the second panel member |
| Content Studio voice cloning | Says the correction in your own voice |

## Limits

- Each recording can be up to 30 seconds.
- The coach judges your words and grammar, not your accent.
- This is practice only, not medical, legal or financial advice.
- Recordings are sent to Sarvam for processing and the app does not store them. Your best scores stay in your browser.
- Documents must be a PDF or photo of up to 5 MB. They are sent to Sarvam for reading and the app does not store them.
- Voice copying happens only when you press **Hear it in my voice**. Your recording is sent to Sarvam and the app does not store it.
- There is a daily usage limit.
