const $ = (id) => document.getElementById(id);

const LANGUAGES = {
  "en-IN": "English", "hi-IN": "Hindi", "bn-IN": "Bengali", "gu-IN": "Gujarati", "kn-IN": "Kannada",
  "ml-IN": "Malayalam", "mr-IN": "Marathi", "od-IN": "Odia", "pa-IN": "Punjabi", "ta-IN": "Tamil", "te-IN": "Telugu",
};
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
  $("error").textContent = message;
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
  $("scene-title").textContent = scene.title;
  $("scene-goal").textContent = scene.goal;
  $("partner-name").textContent = `You are talking to ${scene.partner.split(",")[0]}`;
  $("turns").replaceChildren();
  $("rounds").replaceChildren();
  $("finish").hidden = true;
  $("practise").classList.remove("answered");
  $("mic").hidden = false;
  $("mic").disabled = true;
  $("mic-hint").textContent = "Setting the scene…";
  partnerSays("", null);
  show("practise", "scene-title");
  try {
    const data = await api("/api/start", json(session));
    if (id !== run) return;
    session.history.push({ who: "partner", text: data.reply });
    for (let i = 0; i < data.rounds; i++) $("rounds").append(element("li"));
    partnerSays(data.reply, data.audio);
    $("mic").disabled = false;
    $("mic-hint").textContent = "Tap the mic and answer";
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

async function startRecording() {
  const id = run;
  $("error").hidden = true;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    return fail("This browser can't record. Open the link in Chrome or Safari over https.");
  }
  $("mic").disabled = true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    $("mic").disabled = false;
    return fail("The microphone is blocked. Allow it in your browser's site settings, then tap the mic.");
  }
  if (id !== run) return stream.getTracks().forEach((track) => track.stop());
  voice.pause();

  const context = new AudioContext();
  const meter = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(meter);
  const samples = new Uint8Array(meter.fftSize);
  (function pulse() {
    if (context.state === "closed") return;
    meter.getByteTimeDomainData(samples);
    const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v - 128)), 0);
    $("mic").style.setProperty("--level", Math.min(1, peak / 60).toFixed(2));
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
    $("mic").classList.remove("recording");
    $("mic").style.setProperty("--level", 0);
    $("mic").setAttribute("aria-label", "Start recording");
    if (!current.discard && id === run) sendAnswer(new Blob(chunks, { type: current.mimeType }));
  };
  current.start();
  recorder = current;
  $("mic").disabled = false;
  $("mic").classList.add("recording");
  $("mic").setAttribute("aria-label", "Stop recording and send");
  $("mic-hint").textContent = "Listening. Tap again when you finish (30 seconds at most).";
}

async function sendAnswer(blob) {
  const id = run;
  $("mic").disabled = true;
  $("mic-hint").textContent = "Thinking about your answer…";
  const form = new FormData();
  form.append("audio", blob, blob.type.includes("mp4") ? "answer.mp4" : "answer.webm");
  form.append("session", JSON.stringify(session));
  try {
    const data = await api("/api/turn", { method: "POST", body: form });
    if (id !== run) return;
    session.history.push({ who: "you", text: data.heard.slice(0, 1500) }, { who: "partner", text: data.reply.slice(0, 1500) });
    const turn = element("div", undefined, "turn");
    const coach = element("div", undefined, "coach");
    for (const [label, text] of [["Good", data.good], ["Fix", data.fix], ["Try saying", data.better]]) {
      const row = element("p");
      row.append(element("b", label), text);
      coach.append(row);
    }
    turn.append(element("p", data.heard, "said"), coach);
    $("turns").prepend(turn);
    progress();
    $("practise").classList.add("answered");  // shrink the stage so the correction shows on a phone
    partnerSays(data.reply, data.audio);
    $("finish").hidden = false;
    $("mic").hidden = data.done;
    $("mic-hint").textContent = data.done ? "That was the last question." : "Your correction is below. Tap the mic to answer.";
  } catch (error) {
    if (id !== run) return;
    fail(error.message);
    $("mic-hint").textContent = "Tap the mic and try again";
  }
  $("mic").disabled = false;
}

function remember(title, score) {
  try {
    const best = JSON.parse(localStorage.getItem("bolo") || "{}");
    const before = best[title];
    best[title] = Math.max(score, before ?? 0);
    localStorage.setItem("bolo", JSON.stringify(best));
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
  $("finish").textContent = "Writing your report…";
  try {
    const data = await api("/api/report", json(session));
    if (id !== run) return;
    const scores = ["clarity", "grammar", "politeness"];
    const overall = Math.round(scores.reduce((sum, name) => sum + data[name], 0) / scores.length);
    const before = remember(session.scene.title, overall);
    $("overall").textContent = `${overall}/100`;
    $("best").textContent = before === undefined ? "Your first try at this scene." : `Your best before this: ${before}.`;
    $("summary").textContent = data.summary;
    $("scores").replaceChildren(...scores.flatMap((name) => {
      const label = element("dt");
      label.append(element("span", name), element("span", data[name]));
      const bar = element("dd");
      const fill = element("i");
      fill.style.width = `${data[name]}%`;
      bar.append(fill);
      return [label, bar];
    }));
    $("mistakes").replaceChildren(...data.mistakes.map((text) => element("li", text)));
    $("practise-next").textContent = data.practise;
    show("report", "report-title");
  } catch (error) {
    if (id === run) fail(error.message);
  }
  $("finish").disabled = false;
  $("finish").textContent = "See my report";
}

function goHome() {
  run++;
  stopRecording(true);
  voice.pause();
  show("home");
}

for (const [code, name] of Object.entries(LANGUAGES)) {
  $("practice").append(new Option(name, code, code === "en-IN", code === "en-IN"));
  $("help").append(new Option(name, code, code === "hi-IN", code === "hi-IN"));
}
SCENES.forEach(([title, partner, goal, line], i) => {
  const button = element("button");
  button.type = "button";
  const [tone, on] = TONES[i % TONES.length];
  button.style.setProperty("--tone", tone);
  button.style.setProperty("--on", on);
  button.append(element("q", line), element("span", title));
  button.onclick = () => startScene({ title, partner, goal });
  const item = element("li");
  item.append(button);
  $("scenes").append(item);
});

$("custom").onsubmit = async (event) => {
  event.preventDefault();
  const id = ++run;
  const button = event.submitter || $("custom").querySelector("button");
  $("error").hidden = true;
  button.disabled = true;
  button.textContent = "Setting…";
  try {
    const scene = await api("/api/scene", json({ description: $("describe").value.trim() }));
    if (id === run) await startScene(scene);
  } catch (error) {
    if (id === run) fail(error.message);
  }
  button.disabled = false;
  button.textContent = "Set the scene";
};
$("mic").onclick = () => (recorder ? stopRecording(false) : startRecording());
$("mic").setAttribute("aria-label", "Start recording");
$("replay").onclick = () => { voice.currentTime = 0; voice.play().catch(() => {}); };
$("finish").onclick = makeReport;
$("again").onclick = () => startScene(session.scene);
$("other").onclick = $("home-btn").onclick = goHome;
