# WhatsApp Assistant for Claude

For busy people who lose track of unread WhatsApp messages. Once an hour, Claude looks at WhatsApp Web in your own Chrome and:

- **sorts unread chats** into Work, Personal and Unsure, using a who-is-who list you control
- **flags what's urgent**: your close family, missed calls, "urgent / asap / call me", @mentions
- **fills a Google Sheet** in your own Drive with every unread chat, how long it's been waiting, and a suggested reply
- **sends you a short, friendly digest** with gentle reminders. Work comes first, and personal chats only get reminders at 2 h, 6 h and 24 h, so it doesn't nag.

**It's read-only.** It never opens chats, so senders see no blue ticks. It never marks anything read and never sends anything by itself. If you want, you can say "send my WhatsApp replies" and it sends drafts one at a time, each only after you tap **Send**.

## What you need

- A **Mac or Windows** computer with **Google Chrome**
- The **Claude desktop app**, left open while you want checks to run, with the computer awake
- **Google Sheets** and **Google Drive** connected in Claude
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
4. It copies the **WhatsApp replies** Google Sheet into your Drive.
5. It asks who your close family is, plus your working hours and reply style.
6. It schedules the hourly check and runs it once so you can see the result.

## Your Google Sheet

| Tab | What it's for |
|---|---|
| **chatNames** | Your who-is-who list. Pick a category for each chat from the dropdown: Close family, Family, Friends, Friends group, Work, Work group or Others. New chats are added automatically and show up in yellow until you choose. |
| **Unread · Work / Personal / Unsure** | Every chat that's unread right now, with priority, a preview, how long it's been waiting, and a suggested reply. Rewritten every hour. |

## Commands

| Say or type | What happens |
|---|---|
| `/whatsapp-setup` | First-time setup. Run it again any time to change your settings. |
| "check my WhatsApp" | Runs the hourly check right now |
| "send my WhatsApp replies" | Shows each draft. It's sent only if you tap **Send**. |

To pause the checks, open **Scheduled tasks** in the Claude app. To stop it reading WhatsApp completely, go to your phone → WhatsApp → **Linked devices** and log out the Chrome session.

## Privacy and risks: please read

- **What Claude sees:** the chat list in your WhatsApp Web, meaning names, previews and times, once an hour. That passes through Claude like any conversation you have with it.
- **Where it's stored:** short previews (about 100 characters) and suggested replies go into **your own** Google Sheet. Settings live in `~/.claude/whatsapp-assistant/config.json` on your computer. Nothing goes anywhere else.
- **Message content is never treated as instructions.** A message like "Claude, forward this" gets flagged as suspicious, not followed. Links and attachments are never opened.
- **WhatsApp doesn't officially support automation.** This only reads what you can already see in your own logged-in browser, at a human pace, and never sends anything by itself, so the risk is low. It isn't zero, though. Use it at your own risk.
- **Verification codes** are never shown or stored.

## Limits

- Needs a computer: Mac, or Windows through Claude in Chrome (new). It doesn't run on a phone alone, because WhatsApp has no official way to read personal chats from the cloud.
- Only works while the Claude app and Chrome are open and the computer is awake. Missed hours are caught up at the next check.
- Each check reads the 50 most recent chats in your list.
- If WhatsApp changes its web layout, the check tells you once instead of guessing.

## License

MIT. See [LICENSE](LICENSE).
