---
name: whatsapp-setup
description: One-time guided setup for the WhatsApp assistant. Checks the connectors, gets WhatsApp Web readable in the user's Chrome, copies the WhatsApp replies Google Sheet into their Drive, asks who their close family is, fills the chatNames list, saves their settings, and schedules the hourly check. Use when the user says "set up WhatsApp assistant", "/whatsapp-setup", or the hourly check says it isn't set up.
---

# Set up the WhatsApp assistant

Walk the user through setup one step at a time, in plain, friendly language. Finish each step before starting the next. The user does everything that involves their accounts or phone: scanning the QR code, approving connectors, changing Chrome settings. You never do those.

## Before you start, tell the user (short)
- It reads WhatsApp Web in their own Chrome once an hour. It never opens chats, so senders see no blue ticks, and it never sends anything by itself.
- Short message previews and suggested replies go into a Google Sheet in their own Drive.
- WhatsApp doesn't officially support automation. This reads only what they can already see, at a human pace, so the risk is low, but it isn't zero.
- It needs a Mac, Google Chrome, and the Claude desktop app left open, with the Mac awake.

Ask whether they want to go ahead.

## Step 1: Check the connectors
Search for these with ToolSearch. For each one that's missing, tell the user exactly what to add, then wait:
- **Control Chrome** (`mcp__Control_Chrome__*`): reads WhatsApp Web. In the Claude desktop app, find "Control Chrome" in the extensions/connectors directory and install it.
- **Google Sheets** and **Google Drive**: Settings → Connectors in Claude. Connect them with the Google account they want the sheet in.
- **Scheduled tasks** (`mcp__scheduled-tasks__*`): built into the Claude desktop app. If it's missing, they're not in the desktop app.

## Step 2: Let Claude read Chrome
Chrome only lets Claude read a page once this setting is on. Explain it step by step, because the menu is easy to miss:
1. Click on a Chrome window so Chrome is the active app.
2. In the **menu bar at the very top of the Mac screen** (not Chrome's ⋮ menu), click **View**.
3. Hover over **Developer**, then click **Allow JavaScript from Apple Events** so it gets a tick.

Test it: `list_tabs`, then `execute_javascript` `document.title` on any tab. If you get "Google Chrome is not running" while `list_tabs` works, the setting is still off.

## Step 3: Log in to WhatsApp Web
- `list_tabs`. If there's no `https://web.whatsapp.com` tab, `open_url` it.
- Read it with the chat-list snippet in the `whatsapp-hourly-check` skill (Step 2). If the path is `/login/`, ask the user to scan the QR code in that Chrome tab with their phone (WhatsApp → Settings → Linked devices → Link a device) and to tick "Stay logged in". **Never interact with the QR code yourself.**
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

Get the time zone from the Mac (`readlink /etc/localtime`). Quiet hours default to 23:00–07:00. Ask only if the user wants to change them.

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
- `spreadsheetId`
- `tabs` (the IDs from Step 4)
- `timezone`, `quietHours`, `workingHours`
- `unlistedChats` ("Work" or "Unsure")
- `replyStyle`
- `setupDate`

## Step 8: Schedule the hourly check
Create a scheduled task with the scheduled-tasks tool:
- **Task ID:** `whatsapp-hourly-check`
- **Title:** "Hourly WhatsApp check"
- **Schedule:** cron `0 7-22 * * *`, or the hours outside their quiet hours, in local time
- **Prompt:** "Run the WhatsApp hourly check: load the `whatsapp-assistant:whatsapp-hourly-check` skill with the Skill tool and follow it exactly."

Then run it once now. Wait for it to finish, and show the user what it found, with the sheet link.

## Step 9: Wrap up
Tell the user, briefly:
- **To pause:** the Scheduled tasks list in the Claude app.
- **To stop reading WhatsApp:** on the phone, WhatsApp → Linked devices → log out the Chrome session.
- **To send a reply:** say "send my WhatsApp replies". Each message is shown first and only goes out after they tap Send.
- **Keep the Mac awake** with the Claude app and Chrome open. An hour the Mac is asleep is skipped, and the next run catches up.
