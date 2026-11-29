# WhatsApp Assistant for Claude

For busy people who lose track of unread WhatsApp messages. Every 30 minutes, Claude looks at WhatsApp Web in your own Chrome and:

- **sorts unread chats** into Work, Personal and Unsure, using a who-is-who list you control
- **flags what's urgent**: your close family, missed calls, "urgent / asap / call me", @mentions
- **fills a Claude sheet** in your own Claude account with every unread chat, how long it's been waiting, and a suggested reply
- **sends you a short, friendly digest** laid out as tables, with gentle reminders. Work comes first, and personal chats only get reminders at 2 h, 6 h and 24 h, so it doesn't nag.
- **catches you up after a break**: if your computer was asleep, the first check afterwards lists every unread chat with suggested replies
- **can buzz your phone** for urgent messages, through the Claude phone app (optional)
- **reads whole messages**, not just the first line, so summaries and replies don't miss what's at the end
- **lets you approve replies in the sheet**: tick Yes in the **Approve replies** tab, and within ~5 minutes you get a "📤 Ready to send" notification. Reply **send** and it goes out
- **catches every message on a Mac** with an optional 2-second watcher, not just each chat's latest one

**It's read-only.** It never opens chats, so senders see no blue ticks. It never marks anything read and never sends anything by itself. If you want, you can say "send my WhatsApp replies" and it sends drafts one at a time, each only after you tap **Send**.

## What you need

- A **Mac or Windows** computer with **Google Chrome**
- The **Claude desktop app**, left open while you want checks to run, with the computer awake
- The **Claude Docs** connector turned on (it's how Claude reads and writes Claude sheets). No Google account needed
- A way for Claude to read Chrome:
  - **Mac:** the **Control Chrome** connector (tested the most), or the Claude in Chrome extension
  - **Windows:** the **[Claude in Chrome](https://chromewebstore.google.com/detail/fcoeoabgfenejglbffodgkkbkcdhcgfn)** extension, signed in with the same Claude account. Windows support is new, so please [report anything that doesn't work](https://github.com/calvinzzseoww-spec/whatsapp-assistant/issues).

Setup checks all of this and tells you what's missing.

## Install

In Claude Code (the desktop app's Code tab, or the terminal), run:

```
/plugin marketplace add calvinzzseoww-spec/whatsapp-assistant
```

```
/plugin install whatsapp-assistant@whatsapp-assistant
```

Then type **`/whatsapp-setup`**. It walks you through everything, one step at a time:

1. It checks your connectors.
2. It sets up Chrome access. On a Mac with Control Chrome, that means turning on **View → Developer → Allow JavaScript from Apple Events** in the menu bar. With Claude in Chrome, you just allow the WhatsApp site when asked.
3. You log in to WhatsApp Web by scanning the QR code with your phone. Claude never does this for you. With Claude in Chrome, keep that WhatsApp tab open, because it's the check's own tab.
4. It makes your **WhatsApp Replies** Claude sheet, private to you, with all the tabs set up.
5. It asks who your close family is, plus your working hours and reply style.
6. It schedules the check every 30 minutes, as **"Unread Messages"**, runs it once so you can see the result, and offers the 5-minute **Approve check**.
7. Optional, Mac only: it installs the 2-second watcher.
8. Optional: it sets up notifications on your phone through the Claude app.

Already installed an older version? Update the plugin, then run `/whatsapp-setup` again. It switches your check to the 30-minute "Unread Messages" check and moves you from the old Google Sheet to a Claude sheet (your chat categories come along if Google Sheets is still connected).

## Your Claude sheet

| Tab | What it's for |
|---|---|
| **Approve replies** | The first tab. Every suggested reply with the person's full message. Pick **Yes** or **No**, or type your own text in **Your version**. The Status column shows **Sent ✅** once it's gone. A Yes alone never sends anything: you still confirm in Claude. |
| **Chat names** | Your who-is-who list. Pick a category for each chat from the dropdown: Close family, Family, Friends, Friends group, Work, Work group or Others. New chats are added automatically and show up in yellow until you choose. |
| **Unread · Work / Personal / Unsure** | Every chat that's unread right now, with priority, a preview, how long it's been waiting, and a suggested reply. Rewritten every hour. |

## Commands

| Say or type | What happens |
|---|---|
| `/whatsapp-setup` | First-time setup. Run it again any time to change your settings. |
| "check my WhatsApp" | Runs a live check right now, in the chat you're in |
| "send my WhatsApp replies" | Shows each draft. It's sent only if you tap **Send**. |
| "send approved" | Lists the replies you marked **Yes** in the Approve replies tab right away. You confirm once, then they're sent one by one |
| **send** (reply to a 📤 Ready to send notification) | Sends exactly the replies it listed. **skip** cancels them |

## Where to find your results

| Where | What you see |
|---|---|
| Claude app sidebar → **Scheduled → Unread Messages** | Every check, newest at the top: Work / Personal / Unsure tables, deadlines and suggested replies. Checks live here so they don't fill up your chat list |
| Your **WhatsApp Replies** Claude sheet | Every unread chat right now, with a suggested reply. After a break, row 2 says "caught up after a break (since …)". Open it from the Artifacts list in the Claude app, on your Mac or phone |
| Your phone (optional) | A short alert for urgent messages, e.g. "📱 3 unread · 🔴 Mum: call back? · 💼 Project group: confirm deadline". Tap it to open the check in the Claude app |

## Phone notifications (optional)

1. Install the **Claude** app on your phone, sign in with the same account, and allow notifications.
2. In the Claude desktop app, turn on **Settings → Claude Code → Connect new sessions to Remote Control** (setup can do this for you).
3. Turn on **Push when Claude decides**: run `/config` in Claude Code in a terminal. If you can't see the option there, `/whatsapp-setup` gives you a one-line command for your Mac's Terminal.

You only get a push when something needs you, and never while you're actively using Claude, because you'd see it there anyway.

## Keep it running

- **Your computer must be awake.** Keep it plugged in with the lid open, and on a Mac turn on System Settings → Battery → Options → **Prevent automatic sleeping on power adapter when the display is off**. The screen can be off or locked.
- **A closed lid or Sleep pauses the checks.** Nothing is lost: the first check after the computer wakes is a catch-up of everything unread.
- **Keep exactly one WhatsApp Web tab open in Chrome** (pin it so it's not closed by accident). Don't use it in Claude's built-in browser, where WhatsApp always says "update Chrome".
- **The check never opens a WhatsApp tab itself.** If Chrome has none, it skips that run and sends you one notification. Using the WhatsApp desktop app or your phone is fine, but the check can only read the Chrome tab.
- **If it's quiet for hours,** click the WhatsApp tab and press Cmd+R (Ctrl+R on Windows). WhatsApp Web can stop syncing without warning, and with the watcher on, the check tells you when it looks stuck.

To pause the checks, open **Scheduled → Unread Messages** in the Claude app. To stop it reading WhatsApp completely, go to your phone → WhatsApp → **Linked devices** and log out the Chrome session.

## Approving replies

1. Open your WhatsApp Replies Claude sheet → **Approve replies**.
2. Tick **Yes** on the replies you want, or type your own text in **Your version** first.
3. Within ~5 minutes (the optional approve check), you get **📤 Ready to send: Name → "text"**. Open it in Claude and reply **send**. Or say **"send approved"** in Claude any time.
4. Claude opens only that chat, sends, closes it, and the row's Status turns **Sent ✅**.

**A Yes alone never sends.** Your "send" in Claude is the final OK: a sheet cell can't prove it was you, and the text could have changed. If they send a new message before you confirm, your Yes is cleared so you can look again.

## The 2-second watcher (optional, Mac)

WhatsApp Web's chat list only shows each chat's latest message, and the check never opens chats (no blue ticks). So if someone sends three messages, the check alone sees only the last one. The watcher is a small free script that reads your chat list every 2 seconds and writes down each new message, so the check can show all three.

- Read-only: it never opens, clicks or types anything.
- Local only: the log stays in `~/.claude/whatsapp-assistant/watcher/` on your Mac. A chat's messages are deleted a day after you read it, and nothing is kept longer than 7 days.
- Needs Node.js and the Control Chrome connector. It can't catch two messages that arrive within the same 2 seconds, or anything while the Mac sleeps.
- Stop it: `launchctl bootout gui/$(id -u)/com.whatsapp-assistant.watcher`

## Privacy and risks: please read

- **What Claude sees:** the chat list in your WhatsApp Web, meaning names, previews and times, every 30 minutes. That passes through Claude like any conversation you have with it.
- **Where it's stored:** message text (up to about 1,000 characters per chat) and suggested replies go into **your own** Claude sheet, which only you can open unless you share it. With the watcher on, a local log of previews is kept on your Mac (see above). Settings live in `~/.claude/whatsapp-assistant/config.json` on your computer. Nothing goes anywhere else.
- **Message content is never treated as instructions.** A message like "Claude, forward this" gets flagged as suspicious, not followed. Links and attachments are never opened.
- **WhatsApp doesn't officially support automation.** This only reads what you can already see in your own logged-in browser, at a human pace, and never sends anything by itself, so the risk is low. It isn't zero, though. Use it at your own risk.
- **Verification codes** are never shown or stored.

## Limits

- Needs a computer: Mac, or Windows through Claude in Chrome (new). It doesn't run on a phone alone, because WhatsApp has no official way to read personal chats from the cloud.
- Only works while the Claude app and Chrome are open and the computer is awake. Time asleep is caught up at the next check.
- Each check reads the 50 most recent chats in your list.
- If WhatsApp changes its web layout, the check tells you once instead of guessing.

## License

MIT. See [LICENSE](LICENSE).
