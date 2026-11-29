// The 2-second watcher.
//
// WhatsApp Web's chat list only shows each chat's latest message. To catch every
// message without opening chats (so nobody gets blue ticks), this script reads the
// chat list in your Chrome tab every 2 seconds and writes down each new preview the
// moment it appears. The 30-minute check then reads that log, so it can report every
// message that came in, not just the latest one.
//
// Read-only: it runs one DOM read in the WhatsApp Web tab and never clicks, types,
// opens a chat or opens a tab. No Claude, no API, no cost.
//
// Writes (all in ~/.claude/whatsapp-assistant/watcher/, or $WHATSAPP_WATCH_DIR):
//   preview-log.jsonl     one line per new message seen; deleted a day after you read the chat (7 days at most)
//   watcher-state.json    the last preview of each chat, so a restart doesn't log twice
//   watcher-status.json   is it running, when it last read the list, and any problem
//
// Run it by hand with `node watch-previews.js`. Normally /whatsapp-setup installs it as
// a macOS LaunchAgent (com.whatsapp-assistant.watcher). Mac only: it uses osascript to
// read Chrome, which needs Chrome's View > Developer > Allow JavaScript from Apple Events.

import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const DIR = process.env.WHATSAPP_WATCH_DIR || path.join(os.homedir(), ".claude", "whatsapp-assistant", "watcher");
const TZ = process.env.WHATSAPP_TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;
const LOG = path.join(DIR, "preview-log.jsonl");
const STATE = path.join(DIR, "watcher-state.json");
const STATUS = path.join(DIR, "watcher-status.json");

const EVERY_MS = 2_000; // pause between reads
const AFTER_PROBLEM_MS = 10_000; // pause after Chrome is closed, logged out, etc.
const AFTER_READ_HOURS = 24; // a read chat's messages are deleted this long after you read it
const KEEP_MAX_DAYS = 7; // unread messages are never kept longer than this
const STATUS_EVERY_MS = 30_000; // how often the "still OK" time is saved
const TIMEOUT_MS = 20_000; // give up on a read that hangs

// Runs inside the WhatsApp Web page. Read-only: it only reads text from the chat list.
const PAGE_JS = `(()=>{
  const clean = s => (s || '').replace(/[\\u200e\\u200f\\u202a-\\u202e]/g, '').trim();
  const rows = [...document.querySelectorAll('#pane-side [role="listitem"], #pane-side [role="row"]')];
  const chats = rows.map(r => {
    const titles = [...r.querySelectorAll('span[title]')].map(e => clean(e.getAttribute('title')));
    const lines = r.innerText.split('\\n').map(clean).filter(Boolean);
    const name = titles[0] || '';
    const isTime = l => /^(\\d{1,2}:\\d{2}(\\s?[AP]M)?|Yesterday|Today|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|\\d{1,2}\\/\\d{1,2}\\/\\d{2,4})$/i.test(l);
    const unreadLine = lines.find(l => /^\\d+ unread message/.test(l));
    const colon = lines.indexOf(':');
    return {
      name,
      sub: titles.length > 2 ? titles.slice(1, -1).join(' › ') : '',
      time: lines.find(isTime) || '',
      sender: colon > 0 ? lines[colon - 1] : '',
      preview: titles.length > 1 ? titles[titles.length - 1] : '',
      unread: unreadLine ? parseInt(unreadLine, 10) : 0,
      muted: !!r.querySelector('[aria-label*="muted" i], [data-icon*="muted"]'),
    };
  }).filter(c => c.name);
  return JSON.stringify({ path: location.pathname, chats });
})()`;

// Runs in macOS (JavaScript for Automation): finds the WhatsApp Web tab that shows the
// chat list and runs PAGE_JS in it. If several WhatsApp tabs are open (one of them saying
// "WhatsApp is open in another window"), it uses the live one. It never opens, switches
// or clicks anything.
const JXA = `
const chrome = Application('Google Chrome');
let out = JSON.stringify({ problem: 'no_tab' });
if (!chrome.running()) out = JSON.stringify({ problem: 'chrome_closed' });
else {
  let fallback = null;
  search: for (const w of chrome.windows()) for (const t of w.tabs()) {
    if (!String(t.url()).startsWith('https://web.whatsapp.com')) continue;
    if (t.execute({ javascript: "!!document.querySelector('#pane-side')" })) {
      out = t.execute({ javascript: ${JSON.stringify(PAGE_JS)} }) || JSON.stringify({ problem: 'no_result' });
      fallback = null;
      break search;
    }
    if (!fallback) fallback = t;
  }
  if (fallback) out = JSON.stringify(Object.assign(JSON.parse(fallback.execute({ javascript: ${JSON.stringify(PAGE_JS)} }) || '{}'), {
    problem: /open in another window/i.test(fallback.execute({ javascript: 'document.body.innerText.slice(0,200)' }) || '') ? 'open_in_another_window' : undefined,
  }));
}
out;`;

const readChatList = () =>
  new Promise((resolve) => {
    execFile("osascript", ["-l", "JavaScript", "-e", JXA], { timeout: TIMEOUT_MS }, (err, stdout, stderr) => {
      if (err) {
        const text = `${stderr || ""} ${err.message || ""}`;
        if (/JavaScript through AppleScript is turned off|Allow JavaScript from Apple Events/i.test(text))
          return resolve({ problem: "apple_events_js_off" });
        if (/-1743|Not authori[sz]ed to send Apple events/i.test(text)) return resolve({ problem: "automation_not_allowed" });
        return resolve({ problem: "error", detail: text.trim().slice(0, 300) });
      }
      try {
        resolve(JSON.parse(stdout.trim()));
      } catch {
        resolve({ problem: "error", detail: `unreadable result: ${stdout.trim().slice(0, 120)}` });
      }
    });
  });

// One-time codes stay out of the log.
const hideCodes = (text) =>
  /code|otp|tac|verif|passcode|password|pin\b/i.test(text) ? text.replace(/\b\d{4,8}\b/g, "[verification code]") : text;

const isNoise = (preview) => !preview || /typing…|typing\.\.\.|recording audio/i.test(preview);

const readJson = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};

const writeJson = (file, value) => {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
};

const localTime = (d) =>
  d.toLocaleString("en-GB", { timeZone: TZ, dateStyle: "medium", timeStyle: "medium" });

// Clean-up (user's choice, 2026-11-28): once you've read a chat, its saved messages are
// deleted a day later. Messages you haven't read yet stay so the check can still remind
// you, but nothing is kept longer than KEEP_MAX_DAYS.
export function pruneEntries(entries, now = Date.now()) {
  const readDelay = AFTER_READ_HOURS * 3600_000;
  const maxAge = KEEP_MAX_DAYS * 24 * 3600_000;
  // For each chat, the newest "read" that is already more than a day old.
  const readLongAgo = {};
  for (const e of entries) {
    const t = Date.parse(e.seen_at);
    if (e.kind === "read" && now - t > readDelay) readLongAgo[e.chat] = Math.max(readLongAgo[e.chat] || 0, t);
  }
  return entries.filter((e) => {
    const t = Date.parse(e.seen_at);
    if (!Number.isFinite(t) || now - t > maxAge) return false;
    if (e.kind === "read") return now - t <= readDelay; // an old marker has done its job
    return !(readLongAgo[e.chat] && t <= readLongAgo[e.chat]);
  });
}

function pruneLog() {
  if (!fs.existsSync(LOG)) return;
  const entries = [];
  for (const line of fs.readFileSync(LOG, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {}
  }
  const kept = pruneEntries(entries).map((e) => JSON.stringify(e));
  const tmp = `${LOG}.tmp`;
  fs.writeFileSync(tmp, kept.length ? `${kept.join("\n")}\n` : "");
  fs.renameSync(tmp, LOG);
}

// Only start watching when run as a program (not when a test imports pruneEntries).
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

fs.mkdirSync(DIR, { recursive: true });
if (isMain) pruneLog();

// last: chat name -> { sig, unread }
const state = readJson(STATE, { last: {} });
if (!state.last_change_at && fs.existsSync(LOG)) {
  // Older state files didn't keep this: start from the newest logged message.
  const newest = fs.readFileSync(LOG, "utf8").trim().split("\n").pop();
  try {
    state.last_change_at = JSON.parse(newest).seen_at;
  } catch {}
}
const status = {
  pid: process.pid,
  started_at: new Date().toISOString(),
  every_seconds: EVERY_MS / 1000,
  state: "starting",
  last_ok_at: null,
  last_problem: null,
  last_problem_at: null,
  messages_logged: 0,
};
let lastStatusWrite = 0;
let lastPrune = Date.now();
let stateDirty = false;

function saveStatus(force = false) {
  if (!force && Date.now() - lastStatusWrite < STATUS_EVERY_MS) return;
  writeJson(STATUS, status);
  lastStatusWrite = Date.now();
}

function logEntry(entry) {
  fs.appendFileSync(LOG, `${JSON.stringify(entry)}\n`);
  status.messages_logged += 1;
}

function handleChats(chats) {
  const now = new Date();
  for (const c of chats) {
    if (isNoise(c.preview)) continue;
    const preview = hideCodes(c.preview);
    const sig = [c.time, c.sub, c.sender, preview].join("␟");
    const before = state.last[c.name];
    const changed = !before || before.sig !== sig;
    const unreadUp = before && c.unread > (before.unread || 0);

    if (!before) {
      // First time this chat is seen: only note it if it's already unread, so the check has it.
      if (c.unread > 0)
        logEntry({ seen_at: now.toISOString(), seen_local: localTime(now), kind: "already_unread_at_start", chat: c.name, sub: c.sub, sender: c.sender, preview, time_label: c.time, unread: c.unread, muted: c.muted });
    } else if ((before.unread || 0) > 0 && c.unread === 0 && !changed) {
      // You read the chat (on your phone or elsewhere). Marks where its unread messages end.
      logEntry({ seen_at: now.toISOString(), seen_local: localTime(now), kind: "read", chat: c.name, unread: 0 });
    } else if (changed || unreadUp) {
      const jump = c.unread - (before.unread || 0);
      logEntry({
        seen_at: now.toISOString(),
        seen_local: localTime(now),
        kind: changed ? "new_preview" : "unread_went_up_same_preview",
        chat: c.name,
        sub: c.sub,
        sender: c.sender,
        preview,
        time_label: c.time,
        unread: c.unread,
        // More than one message arrived between two reads: the ones in between weren't seen.
        missed: changed && jump > 1 ? jump - 1 : changed ? 0 : Math.max(0, jump - 1),
        // A new preview with nothing unread before or after is almost always your own
        // message (sent from your phone), or one you read straight away.
        likely_yours: changed && c.unread === 0 && (before.unread || 0) === 0,
        muted: c.muted,
      });
    }
    if (changed || !before || before.unread !== c.unread) {
      if (before) state.last_change_at = now.toISOString();
      state.last[c.name] = { sig, unread: c.unread };
      stateDirty = true;
    }
  }
  status.last_change_at = state.last_change_at || null;
  if (stateDirty) {
    writeJson(STATE, state);
    stateDirty = false;
  }
}

// A Mac notification when the watcher has been stuck for 5 minutes, once per problem,
// and only 07:00–23:00. Closing Chrome is your choice, so that one never alerts.
const ALERT_AFTER_MS = 5 * 60_000;
const FIXES = {
  logged_out: "WhatsApp Web is logged out. Scan the QR code in Chrome.",
  open_in_another_window: 'WhatsApp Web is open in another window. Close the extra tab or click "Use here".',
  no_tab: "No WhatsApp Web tab in Chrome. Open web.whatsapp.com.",
  no_chats_showing: "WhatsApp Web isn't showing your chat list. Click its tab and press Cmd+R.",
  apple_events_js_off: "Turn on Chrome → View → Developer → Allow JavaScript from Apple Events.",
  automation_not_allowed: "Allow node to control Google Chrome in System Settings → Privacy & Security → Automation.",
  error: "It can't read WhatsApp Web. Click the WhatsApp tab and press Cmd+R.",
};
let problemSince = 0;
let alerted = false;

function maybeAlert(problem) {
  if (alerted || !FIXES[problem] || !problemSince || Date.now() - problemSince < ALERT_AFTER_MS) return;
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", hour12: false }));
  if (hour < 7 || hour >= 23) return;
  alerted = true;
  const script = `display notification ${JSON.stringify(FIXES[problem])} with title "WhatsApp watcher stopped catching messages"`;
  execFile("osascript", ["-e", script], () => {});
}

async function tick() {
  const result = await readChatList();
  let wait = EVERY_MS;
  let problem = result.problem;
  if (!problem && /\/login/.test(result.path || "")) problem = "logged_out";
  if (!problem && !(result.chats || []).length) problem = "no_chats_showing";

  if (problem) {
    const changedProblem = status.state !== problem;
    status.state = problem;
    status.last_problem = result.detail ? `${problem}: ${result.detail}` : problem;
    status.last_problem_at = new Date().toISOString();
    if (changedProblem) {
      problemSince = Date.now();
      alerted = false;
      console.error(`[${localTime(new Date())}] ${status.last_problem}`);
    }
    maybeAlert(problem);
    saveStatus(changedProblem);
    wait = AFTER_PROBLEM_MS;
  } else {
    const wasProblem = status.state !== "ok";
    problemSince = 0;
    alerted = false;
    handleChats(result.chats);
    status.state = "ok";
    status.last_ok_at = new Date().toISOString();
    if (wasProblem) console.error(`[${localTime(new Date())}] reading the chat list every ${EVERY_MS / 1000} s`);
    saveStatus(wasProblem);
  }

  if (Date.now() - lastPrune > 3600_000) {
    pruneLog();
    lastPrune = Date.now();
  }
  setTimeout(tick, wait);
}

const stop = () => {
  status.state = "stopped";
  saveStatus(true);
  process.exit(0);
};
if (isMain) {
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  saveStatus(true);
  tick();
}
