const $ = (id) => document.getElementById(id);

// languages the partner can speak and the coach can explain in
const LANGUAGES = {
  "en-IN": "English", "ml-IN": "മലയാളം", "hi-IN": "हिन्दी", "ta-IN": "தமிழ்", "te-IN": "తెలుగు", "kn-IN": "ಕನ್ನಡ",
  "bn-IN": "বাংলা", "mr-IN": "मराठी", "gu-IN": "ગુજરાતી", "pa-IN": "ਪੰਜਾਬੀ", "od-IN": "ଓଡ଼ିଆ",
};
// the website itself can be read in more languages than that
const SITE_LANGUAGES = {
  ...LANGUAGES,
  "as-IN": "অসমীয়া", "ur-IN": "اردو", "ne-IN": "नेपाली", "kok-IN": "कोंकणी", "mai-IN": "मैथिली", "doi-IN": "डोगरी",
  "sa-IN": "संस्कृतम्", "ks-IN": "کٲشُر", "sd-IN": "सिन्धी", "sat-IN": "ᱥᱟᱱᱛᱟᱲᱤ", "mni-IN": "ꯃꯤꯇꯩꯂꯣꯟ", "brx-IN": "बर’",
};
const RIGHT_TO_LEFT = ["ur-IN", "ks-IN"];
let strings = {};
let lang = "en-IN";
const t = (text) => strings[lang]?.[text] ?? text;

function say(node, text) {
  node.dataset.i18n = text;
  node.textContent = t(text);
}

function setLanguage(code, save = true) {
  lang = code in SITE_LANGUAGES ? code : "en-IN";
  document.documentElement.lang = lang.split("-")[0];
  document.documentElement.dir = RIGHT_TO_LEFT.includes(lang) ? "rtl" : "ltr";
  for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll("[data-i18n-placeholder]")) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of document.querySelectorAll("[data-i18n-label]")) node.setAttribute("aria-label", t(node.dataset.i18nLabel));
  $("site-language").value = lang;
  $("help").value = lang in LANGUAGES ? lang : "en-IN";
  if (save) {
    try { localStorage.setItem("language", lang); } catch { /* private mode: ask again next time */ }
  }
}
const TONES = [["#ffb426", "#1d1a4d"], ["#0b7478", "#fff"], ["#c8245f", "#fff"], ["#4a3fb5", "#fff"]];
// [title, partner, goal, a line the learner might hear]
const SCENES = [
  ["Job interview", "a hiring manager", "Show why you fit the job and get hired", "Tell me about yourself."],
  ["College interview", "a college admission panel member", "Explain why you want this course", "Why this course?"],
  ["Viva exam", "an external examiner", "Explain your project clearly", "What problem does your project solve?"],
  ["Doctor visit", "a busy doctor", "Describe your symptoms so the doctor understands", "What brings you in today?"],
  ["At the bank", "a bank clerk", "Open an account and ask about charges", "How can I help you?"],
  ["Angry customer", "an upset customer, while the learner is the shop assistant", "Calm the customer and offer a fix", "This is broken already!"],
  ["Asking for a raise", "your manager", "Make a clear case for a higher salary", "You wanted to talk?"],
  ["Airport immigration", "an immigration officer", "Answer questions about your trip clearly", "What is the purpose of your visit?"],
];

let session = null;   // {scene, practice, help, level, history}
let run = 0;          // replies from an abandoned session are ignored
let recorder = null;
let voice = new Audio();

function show(screen, focus) {
  for (const id of ["home", "practise", "report"]) $(id).hidden = id !== screen;
  $("error").hidden = true;
  window.scrollTo(0, 0);
  if (focus) $(focus).focus({ preventScroll: true });
}

function fail(message) {
  say($("error"), message);
  $("error").hidden = false;
  $("error").scrollIntoView({ block: "nearest" });
}

async function api(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  return data;
}

const json = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function partnerSays(text, audio) {
  $("line").textContent = text;
  $("translated").textContent = "";
  $("translate").hidden = !text || session.help === session.practice;
  $("translate").disabled = false;
  voice.pause();
  $("replay").hidden = !audio;
  if (!audio) return;
  voice.src = `data:audio/wav;base64,${audio}`;
  voice.play().catch(() => {});  // autoplay blocked: the replay button still works
}

function progress() {
  const answered = session.history.filter((line) => line.who === "you").length;
  [...$("rounds").children].forEach((dot, i) => dot.classList.toggle("done", i < answered));
}

async function startScene(scene) {
  const id = ++run;
  stopRecording(true);
  session = { scene, practice: $("practice").value, help: $("help").value, level: $("level").value, history: [] };
  // custom scenes arrive with their own translation; ready-made ones are looked up in the page text
  say($("scene-title"), scene.local_title ?? scene.title);
  say($("scene-goal"), scene.local_goal ?? scene.goal);
  say($("partner-name"), scene.local_partner ?? scene.partner.split(",")[0]);
  $("turns").replaceChildren();
  $("rounds").replaceChildren();
  $("finish").hidden = true;
  $("followup").hidden = true;
  // a request abandoned by leaving the screen never re-enables its own button
  $("finish").disabled = false;
  say($("finish"), "See my report");
  $("followup").disabled = false;
  $("practise").classList.remove("answered");
  $("mic").hidden = false;
  $("mic").disabled = true;
  say($("mic-hint"), "Getting ready…");
  partnerSays("", null);
  show("practise", "scene-title");
  try {
    const data = await api("/api/start", json(session));
    if (id !== run) return;
    session.history.push({ who: "partner", text: data.reply });
    for (let i = 0; i < data.rounds; i++) $("rounds").append(element("li"));
    partnerSays(data.reply, data.audio);
    $("mic").disabled = false;
    say($("mic-hint"), "Tap the mic and answer");
  } catch (error) {
    if (id !== run) return;
    show("home");
    fail(error.message);
  }
}

function stopRecording(discard) {
  if (!recorder) return;
  recorder.discard = discard;
  if (recorder.state !== "inactive") recorder.stop();
  recorder = null;
}

async function startRecording(button = $("mic"), hint = $("mic-hint"), send = sendAnswer, listening = "Listening. Tap again when you finish (30 seconds at most).") {
  const id = run;
  const idleLabel = button.dataset.i18nLabel;
  $("error").hidden = true;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    return fail("This browser can't record. Open the link in Chrome or Safari over https.");
  }
  button.disabled = true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    button.disabled = false;
    return fail("The microphone is blocked. Allow it in your browser's site settings, then tap the mic.");
  }
  if (id !== run) {
    if (button !== $("mic")) button.disabled = false;  // the practice mic is reset by startScene
    return stream.getTracks().forEach((track) => track.stop());
  }
  voice.pause();
  document.querySelectorAll("audio").forEach((player) => player.pause());
  $("followup").hidden = true;

  const context = new AudioContext();
  const meter = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(meter);
  const samples = new Uint8Array(meter.fftSize);
  (function pulse() {
    if (context.state === "closed") return;
    meter.getByteTimeDomainData(samples);
    const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v - 128)), 0);
    button.style.setProperty("--level", Math.min(1, peak / 60).toFixed(2));
    requestAnimationFrame(pulse);
  })();

  const chunks = [];
  const current = new MediaRecorder(stream);
  const timer = setTimeout(() => stopRecording(false), 29000);  // the speech API takes up to 30 s
  current.ondataavailable = (event) => chunks.push(event.data);
  current.onstop = () => {
    clearTimeout(timer);
    stream.getTracks().forEach((track) => track.stop());
    context.close();
    button.classList.remove("recording");
    button.style.setProperty("--level", 0);
    button.dataset.i18nLabel = idleLabel;
    button.setAttribute("aria-label", t(idleLabel));
    if (!current.discard && id === run) send(new Blob(chunks, { type: current.mimeType }));
    else say(hint, "");
  };
  current.start();
  recorder = current;
  button.disabled = false;
  button.classList.add("recording");
  button.dataset.i18nLabel = "Stop recording and send";
  button.setAttribute("aria-label", t("Stop recording and send"));
  say(hint, listening);
}

function recording(blob) {
  const form = new FormData();
  form.append("audio", blob, blob.type.includes("mp4") ? "answer.mp4" : "answer.webm");
  return form;
}

// voice cloning takes a WAV of at most 15 seconds, whatever format the browser recorded
async function voiceSample(blob) {
  const context = new AudioContext();
  const decoded = await context.decodeAudioData(await blob.arrayBuffer()).finally(() => context.close());
  if (decoded.duration < 3) return null;
  const rate = 16000;
  const offline = new OfflineAudioContext(1, Math.floor(Math.min(decoded.duration, 14.5) * rate), rate);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  [[16, 16, 4], [20, 1, 2], [22, 1, 2], [24, rate, 4], [28, rate * 2, 4], [32, 2, 2], [34, 16, 2]].forEach(
    ([at, value, size]) => (size === 4 ? view.setUint32(at, value, true) : view.setUint16(at, value, true)));
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([view], { type: "audio/wav" });
}

function myVoiceButton(blob, sentence, language) {
  const box = element("div", undefined, "my-voice");
  const button = element("button");
  button.type = "button";
  say(button, "Hear it in my voice");
  const note = element("small");
  say(note, "This sends your recording to Sarvam to copy your voice. Bolo does not save it.");
  button.onclick = async () => {
    button.disabled = true;
    say(button, "Copying your voice…");
    $("error").hidden = true;
    try {
      const sample = await voiceSample(blob);
      if (!sample) throw new Error("Answer with at least 3 seconds of speech to copy your voice.");
      const form = new FormData();
      form.append("audio", sample, "me.wav");
      form.append("text", sentence.slice(0, 600));
      form.append("language", language);
      const data = await api("/api/my-voice", { method: "POST", body: form });
      const player = element("audio");
      player.controls = true;
      player.src = `data:audio/wav;base64,${data.audio}`;
      button.replaceWith(player);
      voice.pause();
      if (!recorder) player.play().catch(() => {});  // autoplay blocked: the controls still work
    } catch (error) {
      fail(error.message);
      button.disabled = false;
      say(button, "Hear it in my voice");
    }
  };
  box.append(button, note);
  return box;
}

// one spoken request fills in the choices; they stay on screen so a mishearing can be fixed
async function setUp(blob) {
  const id = run;
  $("command").disabled = true;
  say($("command-hint"), "Writing down what you said…");
  let note = "";
  try {
    const data = await api("/api/command", { method: "POST", body: recording(blob) });
    if (id === run) {
      if (data.situation) $("describe").value = data.situation;
      for (const [field, value] of [["practice", data.practice], ["help", data.help], ["level", data.level]]) {
        if (value) $(field).value = value;
      }
      if (data.unsupported) fail("That language is not available for practice yet.");
      else if (data.start && $("describe").value.trim()) $("custom").requestSubmit();
      else {
        note = "Check your choices, then tap Start.";
        $("custom").scrollIntoView({ block: "start" });
      }
    }
  } catch (error) {
    if (id === run) fail(error.message);
  }
  say($("command-hint"), note);
  $("command").disabled = false;
}

async function sendAnswer(blob) {
  const id = run;
  $("mic").disabled = true;
  say($("mic-hint"), "Thinking about your answer…");
  const form = recording(blob);
  form.append("session", JSON.stringify(session));
  try {
    const data = await api("/api/turn", { method: "POST", body: form });
    if (id !== run) return;
    session.history.push({ who: "you", text: data.heard.slice(0, 1500) }, { who: "partner", text: data.reply.slice(0, 1500) });
    const turn = element("div", undefined, "turn");
    const coach = element("div", undefined, "coach");
    for (const [label, text] of [["What you did well", data.good], ["What to fix", data.fix], ["Say it like this", data.better]]) {
      const row = element("p");
      const name = element("b");
      say(name, label);
      const words = element("bdi", text);
      row.append(name, words);
      coach.append(row);
    }
    const said = element("p", data.heard, "said");
    said.dir = "auto";
    coach.append(myVoiceButton(blob, data.better, session.practice));
    turn.append(said, coach);
    $("turns").prepend(turn);
    progress();
    $("practise").classList.add("answered");  // shrink the stage so the correction shows on a phone
    say($("partner-name"), session.scene.local_partner ?? session.scene.partner.split(",")[0]);
    partnerSays(data.reply, data.audio);
    $("followup").hidden = data.done;
    $("finish").hidden = false;
    $("mic").hidden = data.done;
    say($("mic-hint"), data.done ? "That was the last question." : "Your correction is below. Tap the mic to answer.");
  } catch (error) {
    if (id !== run) return;
    fail(error.message);
    say($("mic-hint"), "Tap the mic and try again");
  }
  $("mic").disabled = false;
}

function remember(title, score) {
  try {
    const best = JSON.parse(localStorage.getItem("best-scores") || "{}");
    const before = best[title];
    best[title] = Math.max(score, before ?? 0);
    localStorage.setItem("best-scores", JSON.stringify(best));
    return before;
  } catch {
    return undefined;  // private mode: scores simply aren't kept
  }
}

async function makeReport() {
  const id = run;
  stopRecording(true);
  voice.pause();
  $("finish").disabled = true;
  say($("finish"), "Writing your report…");
  try {
    const data = await api("/api/report", json(session));
    if (id !== run) return;
    const scores = ["clarity", "grammar", "politeness"];
    const names = { clarity: "Clarity", grammar: "Grammar", politeness: "Politeness" };
    const overall = Math.round(scores.reduce((sum, name) => sum + data[name], 0) / scores.length);
    const before = remember(session.scene.title, overall);
    $("overall").textContent = `${overall}/100`;
    say($("best-label"), before === undefined ? "This was your first try." : "Your best score before this:");
    $("best-score").textContent = before ?? "";
    $("goal-chance").hidden = data.goal_chance == null;
    $("goal-score").textContent = `${data.goal_chance}%`;
    $("summary").textContent = data.summary;
    $("scores").replaceChildren(...scores.flatMap((name) => {
      const label = element("dt");
      const title = element("span");
      say(title, names[name]);
      label.append(title, element("span", data[name]));
      const bar = element("dd");
      const fill = element("i");
      fill.style.width = `${data[name]}%`;
      bar.append(fill);
      return [label, bar];
    }));
    $("mistakes").replaceChildren(...data.mistakes.map((text) => Object.assign(element("li", text), { dir: "auto" })));
    $("practise-next").textContent = data.practise;
    show("report", "report-title");
  } catch (error) {
    if (id === run) fail(error.message);
  }
  $("finish").disabled = false;
  say($("finish"), "See my report");
}

function goHome() {
  run++;
  stopRecording(true);
  voice.pause();
  show("home");
}

for (const [code, name] of Object.entries(LANGUAGES)) {
  $("practice").append(new Option(name, code, code === "en-IN", code === "en-IN"));
  $("help").append(new Option(name, code));
}
for (const [code, name] of Object.entries(SITE_LANGUAGES)) {
  $("site-language").append(new Option(name, code));
  const button = element("button", name);
  button.type = "button";
  button.lang = code.split("-")[0];
  button.onclick = () => { setLanguage(code); $("welcome").close(); };
  $("welcome-languages").append(button);
}
$("site-language").onchange = (event) => setLanguage(event.target.value);
$("welcome").addEventListener("cancel", () => setLanguage("en-IN"));
SCENES.forEach(([title, partner, goal, line], i) => {
  const button = element("button");
  button.type = "button";
  const [tone, on] = TONES[i % TONES.length];
  button.style.setProperty("--tone", tone);
  button.style.setProperty("--on", on);
  const quote = element("q");
  const name = element("span");
  say(quote, line);
  say(name, title);
  button.append(quote, name);
  button.onclick = () => startScene({ title, partner, goal });
  const item = element("li");
  item.append(button);
  $("scenes").append(item);
});

$("custom").onsubmit = async (event) => {
  event.preventDefault();
  const id = ++run;
  stopRecording(true);
  const button = event.submitter || $("custom").querySelector(".primary");
  $("error").hidden = true;
  button.disabled = true;
  say(button, "Getting ready…");
  try {
    const scene = await api("/api/scene", json({ description: $("describe").value.trim(), help: $("help").value }));
    if (id === run) await startScene(scene);
  } catch (error) {
    if (id === run) fail(error.message);
  }
  button.disabled = false;
  say(button, "Start this situation");
};
$("translate").onclick = async () => {
  const id = run;
  const text = $("line").textContent;
  $("translate").disabled = true;
  try {
    const data = await api("/api/translate", json({ text: text.slice(0, 600), source: session.practice, target: session.help }));
    if (id === run && $("line").textContent === text) {
      $("translated").textContent = data.text;
      $("translate").hidden = true;
    }
  } catch (error) {
    if (id !== run) return;
    fail(error.message);
    $("translate").disabled = false;
  }
};

$("document").onchange = async () => {
  const file = $("document").files[0];
  $("document").value = "";  // choosing the same file again should work
  if (!file) return;
  const id = ++run;
  stopRecording(true);
  $("error").hidden = true;
  if (file.size > 5_000_000) return fail("Use a PDF or photo up to 5 MB.");
  const form = new FormData();
  form.append("file", file);
  form.append("help", $("help").value);
  form.append("practice", $("practice").value);
  form.append("description", $("describe").value.trim());
  $("document").disabled = true;
  say($("document-hint"), "Reading your document…");
  try {
    const scene = await api("/api/document", { method: "POST", body: form });
    if (id === run) await startScene(scene);
  } catch (error) {
    if (id === run) fail(error.message);
  }
  say($("document-hint"), "");
  $("document").disabled = false;
};

$("followup").onclick = async () => {
  const id = run;
  const last = session.history.at(-1);
  $("followup").disabled = true;
  $("mic").disabled = true;
  $("error").hidden = true;
  say($("mic-hint"), "Thinking of a harder question…");
  try {
    const data = await api("/api/followup", json(session));
    if (id !== run) return;
    last.text = `${last.text}\n${data.reply}`.slice(-1500);  // same turn: the next answer replies to this
    say($("partner-name"), "A second person");
    partnerSays(data.reply, data.audio);
    $("followup").hidden = true;
  } catch (error) {
    if (id !== run) return;
    fail(error.message);
  }
  $("followup").disabled = false;
  $("mic").disabled = false;
  say($("mic-hint"), "Tap the mic and answer");
};

$("mic").onclick = () => (recorder ? stopRecording(false) : startRecording());
$("command").onclick = () => (recorder ? stopRecording(false) : startRecording($("command"), $("command-hint"), setUp,
  "Say your situation and languages, then say start. Tap again when you finish."));
$("replay").onclick = () => { voice.currentTime = 0; voice.play().catch(() => {}); };
$("finish").onclick = makeReport;
$("again").onclick = () => startScene(session.scene);
$("other").onclick = $("home-btn").onclick = goHome;

(async () => {
  try {
    strings = await (await fetch("/static/i18n.json")).json();
  } catch { /* no translations: the page stays in English */ }
  let saved = null;
  try { saved = localStorage.getItem("language"); } catch { /* private mode */ }
  setLanguage(saved ?? "en-IN", false);
  if (!saved) $("welcome").showModal();
})();
