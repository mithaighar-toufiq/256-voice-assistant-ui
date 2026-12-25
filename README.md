# 256 Voice Assistant UI - AI

Built by MITHAIGHAR TOUFIQ

A voice assistant interface that listens with the browser speech recognition
tools when they exist, speaks replies with browser text to speech, and always
works by typing when speech is unsupported or permission is denied.

## How to run

Open `index.html` in a browser. The page itself works offline from `file://`
with no build step, no server and no external assets. Voice input usually
needs a secure context (https or localhost) and, in Chrome, an internet
connection - see Honest limits below. Typing works everywhere.

Files: `index.html`, `style.css`, `script.js`, `README.md`.

## Features

- Microphone input using the Web Speech API (`SpeechRecognition` or the
  `webkitSpeechRecognition` prefix), with live interim transcript, a listening
  indicator, and plain-language messages for denied permission, no speech,
  missing microphone and network failure.
- Spoken replies using `speechSynthesis`, with a voice picker (from the
  voices installed in the browser), a speed control, an on/off switch and a
  stop-speaking button. All guarded: no speech output means text replies.
- Text input fallback that is always available, plus quick-command chips.
- Rule-based commands:
  - Time and date from the device clock.
  - A safe calculator written from scratch (tokenizer plus recursive descent
    parser, no `eval`): add, subtract, multiply, divide, modulo, brackets,
    decimals, word numbers ("five plus three"), percent-of and square root.
    Division by zero and malformed expressions get a clear error reply.
  - Notes: "note ..." to save, "list my notes", "clear all notes", with a
    Notes section showing timestamps and per-note delete.
  - Countdown timer by voice or text, with cancel.
  - Section navigation: "open commands", "open notes", "open about".
  - Name memory: "my name is ..." and "what is my name".
  - Jokes from a built-in list, help, greetings, clear chat, stop speaking.
  - Honest refusal for live weather: no internet or weather service exists
    here, and the assistant says so instead of inventing a forecast.
- Conversation log persisted on the device (last 100 messages), transcript
  download as a text file, and a clear-conversation button.
- User text is rendered with `textContent`, so typed or spoken HTML cannot
  inject markup into the page.

## How it works

1. Speech or typed text goes to `parseCommand()`, a pure function that
   normalizes the text and matches it against ordered patterns. Note capture
   runs first so note text is never mistaken for a command.
2. It returns a reply plus an action (add note, open tab, start timer, and so
   on). The UI layer performs the action, appends both messages to the log,
   persists state in `localStorage` inside try/catch, and speaks the reply if
   speech output is enabled.
3. The calculator converts word operators and word numbers to symbols, then
   parses with operator precedence: brackets, then multiply/divide/modulo,
   then add/subtract, with unary minus support.

## Honest limits

- This is a rule-based assistant, not a cloud AI and not a language model. It
  only understands the fixed command patterns listed in the Commands section.
  Free-form questions get an honest "I do not know that command" reply.
- Speech recognition is provided by the browser, not by this page. Support
  varies: Chrome and Edge usually support it, Firefox generally does not, and
  Safari support is partial. In Chrome, recognition audio is sent to Google
  servers and needs internet - it is not offline and not private to the
  device. This page itself has no server and sends nothing anywhere.
- Microphone access usually requires https or localhost, so opening the file
  directly may block voice input even in a supporting browser. Typing, notes,
  the calculator and the timer all work regardless.
- Text to speech voices depend on what the browser and operating system have
  installed; quality and language coverage vary by device.
