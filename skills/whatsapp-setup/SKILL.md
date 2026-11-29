---
name: whatsapp-setup
description: One-time guided setup for the WhatsApp assistant. Checks the connectors, gets WhatsApp Web readable in the user's Chrome, makes their WhatsApp Replies Claude sheet, asks who their close family is, fills the Chat names list, saves their settings, schedules the 30-minute check, and optionally sets up phone notifications. Use when the user says "set up WhatsApp assistant", "/whatsapp-setup", or the WhatsApp check says it isn't set up.
---

# Set up the WhatsApp assistant

Walk the user through setup one step at a time, in plain, friendly language. Finish each step before starting the next. The user does everything that involves their accounts or phone: scanning the QR code, approving connectors, changing Chrome settings. You never do those.

## Before you start, tell the user (short)
- It reads WhatsApp Web in their own Chrome every 30 minutes. It never opens chats, so senders see no blue ticks, and it never sends anything by itself.
- Message text and suggested replies go into a **Claude sheet** in their own Claude account (private to them).
- WhatsApp doesn't officially support automation. This reads only what they can already see, at a human pace, so the risk is low, but it isn't zero.
- It needs a Mac or Windows computer with Google Chrome and the Claude desktop app, left open and awake while checks should run (the screen can be off, but a closed lid or Sleep pauses the checks). On Windows it's new, so ask them to report anything that doesn't work.

Ask whether they want to go ahead.

## Step 1: Pick the browser connector
Find out the computer type (`uname` prints "Darwin" on a Mac; on Windows, `uname` fails or prints MINGW/MSYS, or you can just ask). Then ToolSearch for both browser connectors:
- **Mac with Control Chrome** (`mcp__Control_Chrome__*`): use it (`browser`: "control-chrome"). This is the path that has been tested the most.
- **Windows, or a Mac without Control Chrome:** use **Claude in Chrome** (`mcp__claude-in-chrome__*`, `browser`: "claude-in-chrome"). If its tools are missing or it says it isn't connected, have the user install the Claude extension from the Chrome Web Store (https://chromewebstore.google.com/detail/fcoeoabgfenejglbffodgkkbkcdhcgfn), sign in with the **same Claude account** as this app, keep Chrome open, then try again. On a Mac they can install Control Chrome from the Claude desktop app's extensions/connectors directory instead.

Also check for these and tell the user exactly what's missing:
- **Claude Docs** (the `guide`, `read` and `update` tools Claude uses for Claude sheets) and the **Artifact** tool. Both come with the Claude app. If Claude Docs is missing, have them turn it on in Settings → Connectors.
- **Scheduled tasks** (`mcp__scheduled-tasks__*`): built into the Claude desktop app (Mac and Windows). If it's missing, they're not in the desktop app.

## Step 2: Let Claude read Chrome
**Control Chrome (Mac only).** Chrome only lets Claude read a page once this setting is on. Explain it step by step, because the menu is easy to miss:
1. Click on a Chrome window so Chrome is the active app.
2. In the **menu bar at the very top of the Mac screen** (not Chrome's ⋮ menu), click **View**.
3. Hover over **Developer**, then click **Allow JavaScript from Apple Events** so it gets a tick.

Test it: `list_tabs`, then `execute_javascript` `document.title` on any tab. If you get "Google Chrome is not running" while `list_tabs` works, the setting is still off.

**Claude in Chrome.** No setting is needed. Test it with `tabs_context_mcp` (`createIfEmpty: true`). If the extension asks the user to allow web.whatsapp.com, they approve it in Chrome.

## Step 3: Log in to WhatsApp Web
- **Control Chrome:** `list_tabs`. If there's no `https://web.whatsapp.com` tab, `open_url` it.
- **Claude in Chrome:** in Claude's tab group, `tabs_create_mcp`, then `navigate` it to `https://web.whatsapp.com`. Tell the user this tab is the check's own WhatsApp tab. They should keep it open and not use WhatsApp Web in another Chrome tab, because WhatsApp allows only one at a time.
- Read the tab with the chat-list snippet from the `whatsapp-hourly-check` skill (Step 2). If the path is `/login/`, ask the user to scan the QR code in that Chrome tab with their phone (WhatsApp → Settings → Linked devices → Link a device) and to tick "Stay logged in". **Never interact with the QR code yourself.**
- Check again until chat rows come back. Don't open any chat.

## Step 4: Make the WhatsApp Replies Claude sheet
If the config already has a `sheet` whose `url` still opens (an earlier setup), keep it and skip to Step 5.
1. Find the Sheets type: Artifact `list` with `scope: "types"` and `type_query: "Sheets"`; take the core **Sheets** type's `type_url`.
2. Create the sheet: Artifact `publish` with that `type_url` and `title: "WhatsApp Replies"` (no files). Note its `url`.
3. `read` with `ref {"object":"project","id":<that url>}`: `files[0].content.id` is the **nodeId**, and `value.artifact.slug` is the **projectId**. Then `guide` with `items: ["topic.sheets"]`.
4. Build the tabs from `templates/claude-sheet-build.json` in this plugin's folder: for each of its `steps`, in order, one `update` with payload `{"kind":"applyEdits","base":<revision>,"edits":<step.edits>}` (the first base is 1, each next one is the revision the last call returned). Then for each sheet in its `conditionalFormats`: `readConditionalFormats`, and one `replaceConditionalFormats` with that read's `fingerprint` as `inPlaceOf` and those rules. Send them exactly as written. If one is refused, fix only what the refusal names and resend.
5. `readSheets` to check there are five tabs: Approve replies, Unread · Work, Unread · Personal, Unread · Unsure, Chat names.
6. Give the user the sheet's link. It's private to them.

**Older setups with a Google Sheet:** make the Claude sheet as above, and tell the user the old Google Sheet is no longer updated (they can delete it). Copy their categories over in Step 6: read the Google `chatNames` tab with the Google Sheets connector if it's connected, and use those names and categories.

## Step 5: Ask a few questions
Use AskUserQuestion:
1. **Close family:** "Who's your close family? Type their names exactly as saved in WhatsApp, separated by commas." Messages from them are always urgent.
2. **Chats you haven't sorted yet:** "Until you give a chat a category, should it count as Work or Unsure?"
3. **Working hours:** e.g. Mon–Fri 9am–6pm, or "no fixed hours". Work reminders only go out in working hours.
4. **Reply style:** e.g. "casual English with one emoji", "short and polite", or "Malay and English mix".

Get the time zone from the computer: on a Mac, `readlink /etc/localtime`; on Windows, `tzutil /g` (convert it to an IANA name such as Asia/Singapore). If neither works, ask. Quiet hours default to 23:00–07:00. Ask only if the user wants to change them.

## Step 6: Fill Chat names
- Read the chat list again. In one `writeCells` on `Chat names` from B7, add one row per chat name, plus any close-family name that wasn't in the list:
  - B: the name
  - C: Person, Group, Business, Unknown number or You
  - D: "Close family" for the names from question 1 (or the category from an older Google Sheet), otherwise `null`
  - E: `null`
  - F: "Setup, <D Mon>"
  - G: `null`
- In the same update, give D7 down to the last row the Category dropdown if there are more than 10 rows (`formatCells` with `cellControl` kind `dropdown` and the id from a `readCells` of `D7`).
- Tell the user to open the Chat names tab and pick a category from the dropdown for each yellow row: Close family, Family, Friends, Friends group, Work, Work group or Others. More chats get added as they come in, and they can change a category at any time.

## Step 7: Save settings
Write `~/.claude/whatsapp-assistant/config.json` (create the folder), following `templates/config.example.json` in this plugin:
- `browser` ("control-chrome" or "claude-in-chrome", from Step 1)
- `sheet`: `{"url": …, "projectId": …, "nodeId": …}` from Step 4
- `watcher` (true if Step 8b installed it)
- `timezone`, `quietHours`, `workingHours`
- `unlistedChats` ("Work" or "Unsure")
- `replyStyle`
- `setupDate`

## Step 8: Schedule the check
Call `list_scheduled_tasks` first. If a task `whatsapp-hourly-check` already exists (an older setup), `update_scheduled_task` it with the values below instead of creating a new one.
- **Task ID:** `whatsapp-hourly-check`
- **Title:** "Unread Messages". Each run shows up as a new session with this name.
- **Schedule:** cron `0,30 7-22 * * *` (every 30 minutes, 07:00–22:30), or the hours outside their quiet hours, in local time
- **Prompt:** "Run the WhatsApp check: load the `whatsapp-assistant:whatsapp-hourly-check` skill with the Skill tool and follow it exactly."

Then run it once now. Wait for it to finish, and show the user what it found, with the sheet link.

**Approve replies session.** Replies are approved in a Claude session kept just for that, not by ticking the sheet. If a task `whatsapp-approve-check` exists from an older setup, turn it off (`update_scheduled_task` with `enabled` false) and tell the user it's no longer needed. Then make the session: if the `mcp__ccd_session__start_session` tool exists (load it with ToolSearch), start one with title "Approve replies", `initiation` "user_asked", in this folder, whose prompt says: "You are the user's Approve replies session. Whenever they say next, check or any replies?, load the `whatsapp-assistant:whatsapp-send` skill and follow its step 2b. Follow every hard rule in that skill. Never open a new WhatsApp tab. A Yes in the sheet never counts as approval. Run it once now." Otherwise, ask the user to start a new chat, name it "Approve replies", and say "next" there whenever they want to send replies.

## Step 8b: The 2-second watcher (optional, Mac only)
WhatsApp Web's chat list shows only each chat's latest message. The watcher is a small background script that reads the chat list every 2 seconds (read-only, no chats opened) and writes down each new message, so the check can show **every** unread message, not just the last one. It's free: no Claude, no API.

Offer it only on a Mac with `"browser": "control-chrome"` and Node.js (`command -v node`; if it's missing, say they can install Node.js from nodejs.org and run setup again). Tell the user before they choose:
- It keeps a local log of message previews in `~/.claude/whatsapp-assistant/watcher/` on this computer only. A chat's messages are deleted a day after they read it, and nothing is kept longer than 7 days. Codes are hidden.
- It sends one Mac notification if it can't read WhatsApp for 5 minutes (logged out, WhatsApp open in another tab).

If they say yes:
1. Copy `scripts/watch-previews.js` from this plugin to `~/.claude/whatsapp-assistant/watch-previews.js` (so plugin updates don't move it).
2. Write `~/Library/LaunchAgents/com.whatsapp-assistant.watcher.plist`: Label `com.whatsapp-assistant.watcher`; ProgramArguments the full path from `command -v node`, then the script path; RunAtLoad and KeepAlive true; ThrottleInterval 30; ProcessType Background; StandardOutPath and StandardErrorPath `~/.claude/whatsapp-assistant/watcher/watcher.log` written as a full path; EnvironmentVariables `WHATSAPP_TZ` = the config's `timezone`.
3. `mkdir -p ~/.claude/whatsapp-assistant/watcher`, then `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.whatsapp-assistant.watcher.plist`.
4. After about 10 seconds, read `~/.claude/whatsapp-assistant/watcher/watcher-status.json`. `state` "ok" means it works. `automation_not_allowed`: the Mac asks to let `node` control Google Chrome, so they click OK (or System Settings → Privacy & Security → Automation). `open_in_another_window`: close the extra WhatsApp tab.
5. Tell them how to stop it: `launchctl bootout gui/$(id -u)/com.whatsapp-assistant.watcher`, and delete the plist to turn it off for good.

## Step 9: Phone notifications (optional)
Ask whether they'd like urgent WhatsApp alerts and the check results on their phone. If yes:
1. They install the **Claude** app on their phone, sign in with the **same Claude account**, and allow notifications for it.
2. **Remote Control for new sessions**, so each check can reach the phone: if the `mcp__ccd_settings__set_setting` tool exists, turn on `connect_new_sessions_to_remote_control` after they say yes. Otherwise point them to the Claude app's Settings → Claude Code.
3. **"Push when Claude decides"** must be on. It's a Claude Code setting, and only the user changes it:
   - In a terminal where `claude` is signed in, run `/config` and switch on **Push when Claude decides**.
   - If that option isn't listed (it's hidden until the terminal version is signed in), on a Mac they can run this in Terminal themselves. It backs up the settings file first:
     `cp ~/.claude.json ~/.claude.json.bak && python3 -c "import json,os;p=os.path.expanduser('~/.claude.json');d=json.load(open(p));d['agentPushNotifEnabled']=True;json.dump(d,open(p,'w'),indent=2);print('Push when Claude decides: ON')"`
   - Never edit `~/.claude.json` yourself, and never sign in for them.
4. Test with one PushNotification. "Disabled in /config" means step 3 isn't done yet. "This terminal is active" means it's set up: pushes are skipped while they're using Claude, and they'll get one at the next check that finds something urgent.

## Step 10: Wrap up
Tell the user, briefly, as a small table:
- **Where the results are:** in the Claude app's sidebar, **Scheduled → Unread Messages**, with the newest run at the top. They're kept out of the normal chat list so it doesn't fill up. Or just say "check my WhatsApp" in any chat for a live check.
- **Keep the computer awake:** plugged in, lid open, with "Prevent automatic sleeping on power adapter when the display is off" turned on (Mac: System Settings → Battery → Options). The screen can be off or locked. A closed lid or Sleep pauses the checks, and the first check after the computer wakes is a **catch-up** that lists every unread chat.
- **Keep exactly one WhatsApp Web tab open in Chrome.** Not in Claude's built-in browser, where WhatsApp always says "update Chrome". If WhatsApp seems quiet for hours, click its tab and press Cmd+R (or Ctrl+R): it can stop syncing without warning.
- **Approve replies session:** say "next" there. It asks about each reply, one at a time (Send, Skip or their own words). Nothing goes out without that answer.
- **To pause:** Scheduled → Unread Messages in the Claude app.
- **To stop reading WhatsApp:** on the phone, WhatsApp → Linked devices → log out the Chrome session.
- **To send a reply:** when a "✍️ N new replies to approve" notification comes, open the **Approve replies** session and say "next". Nothing is ever sent without their answer for that exact message.
