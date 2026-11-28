---
name: whatsapp-setup
description: One-time guided setup for the WhatsApp assistant. Checks the connectors, gets WhatsApp Web readable in the user's Chrome, copies the WhatsApp replies Google Sheet into their Drive, asks who their close family is, fills the chatNames list, saves their settings, schedules the 30-minute check, and optionally sets up phone notifications. Use when the user says "set up WhatsApp assistant", "/whatsapp-setup", or the WhatsApp check says it isn't set up.
---

# Set up the WhatsApp assistant

Walk the user through setup one step at a time, in plain, friendly language. Finish each step before starting the next. The user does everything that involves their accounts or phone: scanning the QR code, approving connectors, changing Chrome settings. You never do those.

## Before you start, tell the user (short)
- It reads WhatsApp Web in their own Chrome every 30 minutes. It never opens chats, so senders see no blue ticks, and it never sends anything by itself.
- Short message previews and suggested replies go into a Google Sheet in their own Drive.
- WhatsApp doesn't officially support automation. This reads only what they can already see, at a human pace, so the risk is low, but it isn't zero.
- It needs a Mac or Windows computer with Google Chrome and the Claude desktop app, left open and awake while checks should run (the screen can be off, but a closed lid or Sleep pauses the checks). On Windows it's new, so ask them to report anything that doesn't work.

Ask whether they want to go ahead.

## Step 1: Pick the browser connector
Find out the computer type (`uname` prints "Darwin" on a Mac; on Windows, `uname` fails or prints MINGW/MSYS, or you can just ask). Then ToolSearch for both browser connectors:
- **Mac with Control Chrome** (`mcp__Control_Chrome__*`): use it (`browser`: "control-chrome"). This is the path that has been tested the most.
- **Windows, or a Mac without Control Chrome:** use **Claude in Chrome** (`mcp__claude-in-chrome__*`, `browser`: "claude-in-chrome"). If its tools are missing or it says it isn't connected, have the user install the Claude extension from the Chrome Web Store (https://chromewebstore.google.com/detail/fcoeoabgfenejglbffodgkkbkcdhcgfn), sign in with the **same Claude account** as this app, keep Chrome open, then try again. On a Mac they can install Control Chrome from the Claude desktop app's extensions/connectors directory instead.

Also check for these and tell the user exactly what's missing:
- **Google Sheets** and **Google Drive**: Settings → Connectors in Claude. Connect them with the Google account they want the sheet in.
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

## Step 4: Copy the Google Sheet
- Copy the template with Google Drive `copy_file`: file ID `1lHImVLqijSC4HyKuPNu8X92-u-rS-gMlrQ5xAqs7sYA`, title "WhatsApp replies". If the copy fails, give the user this link to make the copy themselves, then ask for the new sheet's link: https://docs.google.com/spreadsheets/d/1lHImVLqijSC4HyKuPNu8X92-u-rS-gMlrQ5xAqs7sYA/copy
- `get_spreadsheet` (fields `sheets.properties`) on the new copy. Note the sheet IDs of `chatNames`, `Unread · Work`, `Unread · Personal` and `Unread · Unsure`.
- Give the user the link to their new sheet.

## Step 5: Ask a few questions
Use AskUserQuestion:
1. **Close family:** "Who's your close family? Type their names exactly as saved in WhatsApp, separated by commas." Messages from them are always urgent.
2. **Chats you haven't sorted yet:** "Until you give a chat a category, should it count as Work or Unsure?"
3. **Working hours:** e.g. Mon–Fri 9am–6pm, or "no fixed hours". Work reminders only go out in working hours.
4. **Reply style:** e.g. "casual English with one emoji", "short and polite", or "Malay and English mix".

Get the time zone from the computer: on a Mac, `readlink /etc/localtime`; on Windows, `tzutil /g` (convert it to an IANA name such as Asia/Singapore). If neither works, ask. Quiet hours default to 23:00–07:00. Ask only if the user wants to change them.

## Step 6: Fill chatNames
- Read the chat list again. In one `updateCells` on `chatNames` from row 7, add one row per chat name, plus any close-family name that wasn't in the list:
  - A: the name
  - B: Person, Group, Business, Unknown number or You
  - C: "Close family" only for the names from question 1, otherwise empty
  - D: empty
  - E: "Setup, <D Mon>"
  - F: empty
- Typed `stringValue`s only.
- Tell the user to open the chatNames tab and pick a category from the dropdown for each yellow row: Close family, Family, Friends, Friends group, Work, Work group or Others. More chats get added as they come in, and they can change a category at any time.

## Step 7: Save settings
Write `~/.claude/whatsapp-assistant/config.json` (create the folder), following `templates/config.example.json` in this plugin:
- `browser` ("control-chrome" or "claude-in-chrome", from Step 1)
- `spreadsheetId`
- `tabs` (the IDs from Step 4)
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
- **Keep WhatsApp Web open in Chrome.** Not in Claude's built-in browser, where WhatsApp always says "update Chrome".
- **To pause:** Scheduled → Unread Messages in the Claude app.
- **To stop reading WhatsApp:** on the phone, WhatsApp → Linked devices → log out the Chrome session.
- **To send a reply:** say "send my WhatsApp replies". Each message is shown first and only goes out after they tap Send.
