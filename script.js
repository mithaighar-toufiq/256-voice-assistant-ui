(function () {
  "use strict";

  var JOKES = [
    "Why did the computer go to the doctor? Because it had a virus.",
    "Why do programmers prefer dark mode? Because light attracts bugs.",
    "What did one wall say to the other wall? I will meet you at the corner.",
    "Why did the math book look sad? Because it had too many problems.",
    "What do you call a fish without eyes? A fsh.",
    "Why did the bicycle fall over? Because it was two tired.",
    "How does a penguin build its house? Igloos it together.",
    "What did the ocean say to the beach? Nothing, it just waved."
  ];

  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  var WORD_NUMBERS = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
    fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
    nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
    seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000
  };

  // ---------- Safe calculator: tokenizer + recursive descent, no eval ----------
  function wordsToMath(text) {
    var t = " " + text.toLowerCase() + " ";
    t = t.replace(/\bmultiplied by\b/g, " * ")
      .replace(/\bdivided by\b/g, " / ")
      .replace(/\btimes\b/g, " * ")
      .replace(/\bplus\b/g, " + ")
      .replace(/\bminus\b/g, " - ")
      .replace(/\bmodulo\b/g, " % ")
      .replace(/\bpoint\b/g, ".");
    Object.keys(WORD_NUMBERS).forEach(function (word) {
      t = t.replace(new RegExp("\\b" + word + "\\b", "g"), " " + WORD_NUMBERS[word] + " ");
    });
    return t.trim();
  }

  function tokenize(expr) {
    var tokens = [];
    var i = 0;
    while (i < expr.length) {
      var ch = expr[i];
      if (ch === " " || ch === "\t") { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        var num = "";
        var dots = 0;
        while (i < expr.length && /[0-9.]/.test(expr[i])) {
          if (expr[i] === ".") dots++;
          num += expr[i];
          i++;
        }
        if (dots > 1 || num === ".") return null;
        tokens.push({ type: "num", value: parseFloat(num) });
        continue;
      }
      if ("+-*/%()".indexOf(ch) !== -1) {
        tokens.push({ type: "op", value: ch });
        i++;
        continue;
      }
      return null;
    }
    return tokens;
  }

  function calculate(rawExpr) {
    if (typeof rawExpr !== "string" || !rawExpr.trim()) return { error: "No calculation given." };
    var expr = wordsToMath(rawExpr);
    var tokens = tokenize(expr);
    if (!tokens || tokens.length === 0) return { error: "I could not read that calculation." };
    var pos = 0;

    function peek() { return tokens[pos]; }
    function parseExpr() {
      var value = parseTerm();
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        var op = tokens[pos++].value;
        var rhs = parseTerm();
        value = op === "+" ? value + rhs : value - rhs;
      }
      return value;
    }
    function parseTerm() {
      var value = parseFactor();
      while (peek() && peek().type === "op" && "*/%".indexOf(peek().value) !== -1) {
        var op = tokens[pos++].value;
        var rhs = parseFactor();
        if ((op === "/" || op === "%") && rhs === 0) throw new Error("Division by zero is not possible.");
        if (op === "*") value = value * rhs;
        else if (op === "/") value = value / rhs;
        else value = value % rhs;
      }
      return value;
    }
    function parseFactor() {
      var tok = peek();
      if (!tok) throw new Error("The calculation ends too early.");
      if (tok.type === "op" && tok.value === "-") { pos++; return -parseFactor(); }
      if (tok.type === "op" && tok.value === "+") { pos++; return parseFactor(); }
      if (tok.type === "op" && tok.value === "(") {
        pos++;
        var inner = parseExpr();
        if (!peek() || peek().value !== ")") throw new Error("A closing bracket is missing.");
        pos++;
        return inner;
      }
      if (tok.type === "num") { pos++; return tok.value; }
      throw new Error("Unexpected symbol in the calculation.");
    }

    try {
      var result = parseExpr();
      if (pos !== tokens.length) return { error: "I could not read the whole calculation." };
      if (!isFinite(result)) return { error: "That calculation does not give a finite answer." };
      return { value: result };
    } catch (e) {
      return { error: e.message };
    }
  }

  function formatNumber(n) {
    if (Number.isInteger(n)) return String(n);
    return String(Math.round(n * 1000000) / 1000000);
  }

  function formatTime(d) {
    var h = d.getHours();
    var m = d.getMinutes();
    var suffix = h >= 12 ? "PM" : "AM";
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + suffix;
  }

  function formatDate(d) {
    return WEEKDAYS[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }

  // ---------- Command parser (pure: same input, same reply) ----------
  // ctx: { now: Date, name: string|null, notes: string[], jokeIndex: number }
  // returns { reply, action, data }
  function parseCommand(raw, ctx) {
    ctx = ctx || {};
    var now = (ctx.now && typeof ctx.now.getHours === "function") ? ctx.now : new Date();
    var text = String(raw || "").trim();
    var lower = text.toLowerCase().replace(/[?.!]+$/g, "").replace(/\s+/g, " ").trim();

    function done(reply, action, data) {
      return { reply: reply, action: action || "none", data: data || null };
    }
    if (!lower) return done("I did not catch that. Type a command or press the microphone and speak.");

    // Notes capture first, so note text is never mistaken for a command.
    var noteMatch = text.match(/^(?:note|remember(?: that)?|save note)\s*[:\-]?\s+(.+)$/i);
    if (noteMatch) {
      var noteText = noteMatch[1].trim();
      if (noteText.length > 500) return done("That note is too long. Keep notes under 500 characters.");
      return done("Saved your note: " + noteText, "add-note", noteText);
    }
    if (/^(list|show|read)( my)? notes$/.test(lower) || lower === "my notes") {
      var notes = ctx.notes || [];
      if (!notes.length) return done("You have no saved notes yet. Say note followed by anything to save one.", "open-tab", "notes");
      return done("You have " + notes.length + (notes.length === 1 ? " note" : " notes") + ": " + notes.join("; ") + ".", "open-tab", "notes");
    }
    if (/^(clear|delete)( all)?( my)? notes$/.test(lower)) {
      return done("All notes deleted.", "clear-notes");
    }

    var nameMatch = text.match(/^my name is\s+([a-zA-Z][a-zA-Z\s]{0,39})$/i);
    if (nameMatch) {
      var cleanName = nameMatch[1].trim().replace(/\s+/g, " ")
        .split(" ").map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join(" ");
      return done("Nice to meet you, " + cleanName + ". I will remember your name on this device.", "set-name", cleanName);
    }
    if (lower === "what is my name" || lower === "who am i") {
      return done(ctx.name ? "Your name is " + ctx.name + "." : "You have not told me your name yet. Say: my name is, followed by your name.");
    }
    if (lower === "who are you" || lower === "what is your name" || lower === "your name") {
      return done("I am a rule-based voice assistant demo built for this page. I match fixed commands, I am not a cloud AI.");
    }

    // Timer
    if (lower === "cancel timer" || lower === "stop timer") {
      return done("Timer cancelled.", "cancel-timer");
    }
    var timerMatch = lower.match(/^(?:set )?(?:a )?timer(?: for)?\s+(\d+)\s*(seconds?|minutes?|mins?|secs?)$/) ||
      lower.match(/^remind me in\s+(\d+)\s*(seconds?|minutes?|mins?|secs?)$/);
    if (timerMatch) {
      var amount = parseInt(timerMatch[1], 10);
      var seconds = /^min/.test(timerMatch[2]) ? amount * 60 : amount;
      if (seconds < 1 || seconds > 3600) return done("Timers can be from 1 second to 60 minutes.");
      return done("Timer set for " + amount + " " + timerMatch[2] + ". I will tell you when it finishes.", "timer", seconds);
    }

    // Section navigation
    var tabMatch = lower.match(/^(?:open|show|go to|switch to)(?: the)?\s+(assistant|commands|notes|about)(?: section| tab| page)?$/);
    if (tabMatch) {
      return done("Opening the " + tabMatch[1] + " section.", "open-tab", tabMatch[1]);
    }

    if (/^(clear|delete)( the)? (chat|conversation)$/.test(lower)) {
      return done("Conversation cleared.", "clear-chat");
    }
    if (lower === "stop speaking" || lower === "be quiet" || lower === "stop") {
      return done("Okay, I will stop speaking.", "stop-speaking");
    }

    if (/\b(time)\b/.test(lower) && /^(what|tell|current|now)/.test(lower)) {
      return done("The time is " + formatTime(now) + ".");
    }
    if (/\b(date|day|today)\b/.test(lower) && /^(what|tell|which|current)/.test(lower)) {
      return done("Today is " + formatDate(now) + ".");
    }

    if (/\b(weather|temperature|rain)\b/.test(lower)) {
      return done("I cannot check live weather. I have no internet connection or weather service - I only know fixed commands on this page.");
    }
    if (/\b(joke|funny)\b/.test(lower)) {
      var idx = ((ctx.jokeIndex || 0) % JOKES.length + JOKES.length) % JOKES.length;
      return done(JOKES[idx], "joke", idx);
    }
    if (/^(hi|hello|hey|namaste|salaam|assalamu alaikum)\b/.test(lower)) {
      return done("Hello" + (ctx.name ? ", " + ctx.name : "") + ". Ask me the time, a calculation, a joke, or say note followed by anything to save a note.");
    }
    if (/^(help|what can you do|commands|menu)$/.test(lower)) {
      return done("I can tell the time and date, calculate, save and list notes, set a timer, tell jokes, and open sections. Opening the full command list now.", "open-tab", "commands");
    }
    if (/^(thank you|thanks|shukriya)$/.test(lower)) {
      return done("You are welcome.");
    }
    if (/^(bye|goodbye|see you)$/.test(lower)) {
      return done("Goodbye. Your notes and conversation stay saved on this device.");
    }

    // Percent-of and roots before the general calculator.
    var pct = lower.match(/^(?:what is\s+)?(\d+(?:\.\d+)?)\s*(?:percent|%)\s+of\s+(\d+(?:\.\d+)?)$/);
    if (pct) {
      var pctVal = parseFloat(pct[1]) / 100 * parseFloat(pct[2]);
      return done(pct[1] + " percent of " + pct[2] + " is " + formatNumber(pctVal) + ".");
    }
    var root = lower.match(/^(?:what is\s+)?(?:the\s+)?square root of\s+(\d+(?:\.\d+)?)$/);
    if (root) {
      return done("The square root of " + root[1] + " is " + formatNumber(Math.sqrt(parseFloat(root[1]))) + ".");
    }

    // General calculation: explicit prefix, or a bare math-looking phrase.
    var calcMatch = lower.match(/^(?:calculate|compute|what is|what's|how much is|solve)\s+(.+)$/);
    var expr = null;
    if (calcMatch) expr = calcMatch[1];
    else if (/^[\d\s+\-*/%().]+$/.test(lower) && /\d/.test(lower) && /[+\-*/%]/.test(lower)) expr = lower;
    else if (/\b(plus|minus|times|divided by|multiplied by)\b/.test(lower)) expr = lower;

    if (expr) {
      var result = calculate(expr);
      if (result.error) return done("Sorry, " + result.error.charAt(0).toLowerCase() + result.error.slice(1));
      return done("The answer is " + formatNumber(result.value) + ".");
    }

    return done("I do not know that command yet. I am rule-based, so I only understand my fixed list. Try: what is the time, calculate 12 plus 7, note buy milk, tell me a joke, or say help.");
  }

  // ---------- Storage (guarded) ----------
  function storeGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* in-memory only */ }
  }

  // ---------- App state ----------
  var chat = storeGet("p256-chat", []);
  if (!Array.isArray(chat)) chat = [];
  var notes = storeGet("p256-notes", []);
  if (!Array.isArray(notes)) notes = [];
  var userName = storeGet("p256-name", null);
  var jokeIndex = storeGet("p256-joke", 0);
  if (typeof jokeIndex !== "number") jokeIndex = 0;
  var timerId = null;
  var timerLeft = 0;

  function el(id) { return document.getElementById(id); }

  function renderChat() {
    var log = el("chatLog");
    log.innerHTML = "";
    chat.forEach(function (entry) {
      var bubble = document.createElement("div");
      bubble.className = "bubble " + (entry.who === "user" ? "user" : "assistant");
      var who = document.createElement("span");
      who.className = "who";
      who.textContent = entry.who === "user" ? "You" : "Assistant";
      var body = document.createElement("span");
      body.textContent = entry.text;
      bubble.appendChild(who);
      bubble.appendChild(body);
      log.appendChild(bubble);
    });
    log.scrollTop = log.scrollHeight;
  }

  function pushChat(who, text) {
    chat.push({ who: who, text: text, time: new Date().toISOString() });
    chat = chat.slice(-100);
    storeSet("p256-chat", chat);
    renderChat();
  }

  function renderNotes() {
    var list = el("notesList");
    list.innerHTML = "";
    notes.forEach(function (note, i) {
      var li = document.createElement("li");
      var left = document.createElement("span");
      left.textContent = note.text;
      var right = document.createElement("span");
      var time = document.createElement("time");
      var d = new Date(note.time);
      time.textContent = isNaN(d.getTime()) ? "" : d.toLocaleDateString() + " " + d.toLocaleTimeString();
      var del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.textContent = "Delete";
      del.addEventListener("click", function () {
        notes.splice(i, 1);
        storeSet("p256-notes", notes);
        renderNotes();
      });
      right.appendChild(time);
      right.appendChild(document.createTextNode(" "));
      right.appendChild(del);
      li.appendChild(left);
      li.appendChild(right);
      list.appendChild(li);
    });
    el("notesEmpty").hidden = notes.length > 0;
  }

  function openTab(name) {
    ["assistant", "commands", "notes", "about"].forEach(function (tab) {
      el("panel-" + tab).hidden = tab !== name;
    });
    var tabs = document.querySelectorAll(".tab");
    tabs.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === name);
    });
  }
  document.querySelectorAll(".tab").forEach(function (btn) {
    btn.addEventListener("click", function () { openTab(btn.getAttribute("data-tab")); });
  });

  // ---------- Speech output (guarded) ----------
  var synth = ("speechSynthesis" in window) ? window.speechSynthesis : null;

  function populateVoices() {
    if (!synth) return;
    var voices = [];
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    var select = el("voiceSelect");
    var current = select.value;
    select.innerHTML = "";
    var def = document.createElement("option");
    def.value = "";
    def.textContent = "Browser default voice";
    select.appendChild(def);
    voices.forEach(function (voice, i) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = voice.name + " (" + voice.lang + ")";
      select.appendChild(opt);
    });
    select.value = current;
  }
  if (synth) {
    populateVoices();
    try { synth.onvoiceschanged = populateVoices; } catch (e) { /* optional */ }
  }

  function speak(text) {
    if (!synth || !el("chkSpeak").checked) return;
    try {
      synth.cancel();
      var utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-IN";
      utter.rate = parseFloat(el("rateRange").value) || 1;
      var chosen = el("voiceSelect").value;
      if (chosen !== "") {
        var voices = synth.getVoices() || [];
        if (voices[parseInt(chosen, 10)]) utter.voice = voices[parseInt(chosen, 10)];
      }
      synth.speak(utter);
    } catch (e) { /* speech output is optional */ }
  }
  el("btnStopSpeak").addEventListener("click", function () {
    if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
  });
  el("rateRange").addEventListener("input", function () {
    el("rateText").textContent = parseFloat(el("rateRange").value).toFixed(1) + "x";
  });

  // ---------- Timer ----------
  function stopTimer(silent) {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    timerLeft = 0;
    if (!silent) el("timerText").textContent = "";
  }
  function startTimer(seconds) {
    stopTimer(true);
    timerLeft = seconds;
    function tick() {
      var m = Math.floor(timerLeft / 60);
      var s = timerLeft % 60;
      el("timerText").textContent = "Timer: " + m + ":" + (s < 10 ? "0" : "") + s + " left. Say cancel timer to stop it.";
    }
    tick();
    timerId = setInterval(function () {
      timerLeft--;
      if (timerLeft <= 0) {
        stopTimer(true);
        el("timerText").textContent = "Timer finished.";
        pushChat("assistant", "Your timer finished.");
        speak("Your timer finished.");
      } else {
        tick();
      }
    }, 1000);
  }

  // ---------- Command handling ----------
  function handleCommand(rawText) {
    var text = String(rawText || "").trim();
    if (!text) return;
    pushChat("user", text);
    var result = parseCommand(text, {
      now: new Date(),
      name: userName,
      notes: notes.map(function (n) { return n.text; }),
      jokeIndex: jokeIndex
    });

    if (result.action === "add-note") {
      notes.unshift({ text: result.data, time: new Date().toISOString() });
      storeSet("p256-notes", notes);
      renderNotes();
    } else if (result.action === "clear-notes") {
      notes = [];
      storeSet("p256-notes", notes);
      renderNotes();
    } else if (result.action === "set-name") {
      userName = result.data;
      storeSet("p256-name", userName);
    } else if (result.action === "open-tab") {
      openTab(result.data);
    } else if (result.action === "timer") {
      startTimer(result.data);
    } else if (result.action === "cancel-timer") {
      stopTimer(false);
    } else if (result.action === "joke") {
      jokeIndex = result.data + 1;
      storeSet("p256-joke", jokeIndex);
    } else if (result.action === "stop-speaking") {
      if (synth) { try { synth.cancel(); } catch (e) { /* ignore */ } }
    }

    if (result.action === "clear-chat") {
      chat = [];
      storeSet("p256-chat", chat);
      renderChat();
    }
    pushChat("assistant", result.reply);
    if (result.action !== "stop-speaking") speak(result.reply);
    el("statusText").textContent = "Ready. Type a command or press the microphone button.";
  }

  el("btnSend").addEventListener("click", function () {
    var input = el("cmdInput");
    handleCommand(input.value);
    input.value = "";
    input.focus();
  });
  el("cmdInput").addEventListener("keydown", function (event) {
    if (event.key === "Enter") el("btnSend").click();
  });

  var QUICK = ["What is the time", "Calculate 45 divided by 9", "Tell me a joke", "Note buy milk", "Open commands", "Help"];
  QUICK.forEach(function (label) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "quickBtn";
    b.textContent = label;
    b.addEventListener("click", function () { handleCommand(label); });
    el("quickRow").appendChild(b);
  });

  // ---------- Speech input (guarded, text fallback always works) ----------
  var RecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var recognition = null;
  var listening = false;

  el("supportText").textContent =
    "Speech recognition: " + (RecognitionCtor ? "available in this browser (may need internet in Chrome)" : "not available in this browser - typing works fully") +
    ". Speech output: " + (synth ? "available" : "not available - replies will be text only") + ".";

  function setListening(on) {
    listening = on;
    el("micDot").classList.toggle("listening", on);
    el("btnMic").classList.toggle("listening", on);
    el("btnMic").setAttribute("aria-label", on ? "Stop voice input" : "Start voice input");
    if (!on) el("interimText").textContent = "";
  }

  el("btnMic").addEventListener("click", function () {
    if (!RecognitionCtor) {
      el("statusText").textContent = "Voice input is not supported in this browser. Type your command below instead - everything works by text.";
      el("cmdInput").focus();
      return;
    }
    if (listening && recognition) {
      try { recognition.stop(); } catch (e) { /* ignore */ }
      return;
    }
    try {
      recognition = new RecognitionCtor();
    } catch (e) {
      el("statusText").textContent = "Voice input could not start in this browser. Type your command below instead.";
      return;
    }
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = function () {
      setListening(true);
      el("statusText").textContent = "Listening... speak now.";
    };
    recognition.onresult = function (event) {
      var interim = "";
      var finalText = "";
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += transcript;
        else interim += transcript;
      }
      el("interimText").textContent = interim ? "Hearing: " + interim : "";
      if (finalText.trim()) handleCommand(finalText.trim());
    };
    recognition.onerror = function (event) {
      var messages = {
        "not-allowed": "Microphone permission was denied. Allow microphone access in the browser, or type your command instead.",
        "service-not-allowed": "The browser blocked the speech service. Type your command instead.",
        "no-speech": "I did not hear anything. Press the microphone and try again, or type instead.",
        "audio-capture": "No microphone was found on this device. Type your command instead.",
        "network": "Speech recognition needs a network connection in this browser and it failed. Type your command instead - typing works offline.",
        "aborted": "Voice input stopped."
      };
      el("statusText").textContent = messages[event.error] || ("Voice input error: " + event.error + ". Type your command instead.");
      setListening(false);
    };
    recognition.onend = function () { setListening(false); };
    try {
      recognition.start();
    } catch (e) {
      el("statusText").textContent = "Voice input could not start. Type your command below instead.";
      setListening(false);
    }
  });

  // ---------- Transcript export and clearing ----------
  el("btnExport").addEventListener("click", function () {
    var lines = chat.map(function (entry) {
      return (entry.who === "user" ? "You" : "Assistant") + ": " + entry.text;
    });
    var text = "Voice Assistant UI transcript\nBuilt by MITHAIGHAR TOUFIQ\n\n" + lines.join("\n") + "\n";
    try {
      var blob = new Blob([text], { type: "text/plain" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "voice-assistant-transcript.txt";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 500);
    } catch (e) {
      el("statusText").textContent = "Download is not available in this browser context.";
    }
  });
  el("btnClearChat").addEventListener("click", function () {
    chat = [];
    storeSet("p256-chat", chat);
    renderChat();
    pushChat("assistant", "Conversation cleared. How can I help?");
  });
  el("btnClearNotes").addEventListener("click", function () {
    notes = [];
    storeSet("p256-notes", notes);
    renderNotes();
  });

  // ---------- Command list ----------
  var COMMAND_GROUPS = [
    ["Time and date", ["what is the time", "what is the date today"]],
    ["Calculator", ["calculate 12 plus 7", "what is 45 divided by 9", "15 percent of 200", "square root of 81", "(8 + 2) * 3"]],
    ["Notes", ["note buy milk tomorrow", "list my notes", "clear all notes"]],
    ["Timer", ["timer 30 seconds", "set a timer for 2 minutes", "cancel timer"]],
    ["Sections", ["open commands", "open notes", "open about", "open assistant"]],
    ["About you and me", ["my name is Toufiq", "what is my name", "who are you"]],
    ["Fun and help", ["tell me a joke", "help", "clear chat", "stop speaking"]]
  ];
  var listWrap = el("commandList");
  COMMAND_GROUPS.forEach(function (group) {
    var h = document.createElement("h3");
    h.textContent = group[0];
    listWrap.appendChild(h);
    var ul = document.createElement("ul");
    group[1].forEach(function (cmd) {
      var li = document.createElement("li");
      var code = document.createElement("code");
      code.textContent = cmd;
      li.appendChild(code);
      ul.appendChild(li);
    });
    listWrap.appendChild(ul);
  });

  renderNotes();
  if (chat.length === 0) {
    pushChat("assistant", "Hello" + (userName ? ", " + userName : "") + ". I am a rule-based voice assistant. Ask me the time, a calculation, or say help to see everything I can do.");
  } else {
    renderChat();
  }

  window.VoiceAssistant = {
    parseCommand: parseCommand,
    calculate: calculate,
    formatNumber: formatNumber,
    formatTime: formatTime,
    formatDate: formatDate,
    JOKES: JOKES,
    handleCommand: handleCommand,
    getNotes: function () { return notes.slice(); },
    getChat: function () { return chat.slice(); }
  };
})();
