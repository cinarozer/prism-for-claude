<p align="center">
  <img src="assets/banner.png" alt="Prism: several Claude accounts, side by side, no logging out" width="100%">
</p>

# Prism

**Run several Claude accounts on one Windows PC, at the same time.** Each one is the real Claude desktop app that you already have, with its own login, its own chats and its own coloured taskbar icon.

> Prism is an unofficial community project. It is not made or endorsed by Anthropic. Claude is a trademark of Anthropic.

## Install (about one minute)

You need Windows 10 or 11 and [Claude for Windows](https://claude.ai/download).

1. **[Download the ZIP](../../archive/refs/heads/main.zip)** and unzip it.
2. Double-click **`Add-Account.cmd`** and press Enter.
3. A second Claude opens. Sign in with your other account. Done.

Run `Add-Account.cmd` again for a third, a fourth, as many as you like. Each gets a new colour.

**Windows may warn you** about a downloaded script ("Windows protected your PC"). Choose **More info → Run anyway**. Everything Prism does is in the few readable files in this repo.

**Signing in:** with "Continue with Google", Prism passes the browser's answer on to the new app. If you sign in by email, type the code into the new app instead of clicking the link in the mail, which would open in your first app.

<p align="center">
  <img src="assets/features.png" alt="One icon per account, a shared notebook, and usage of your other accounts beside the message box" width="100%">
</p>

## Extras (both optional, off until you turn them on)

### 📓 Shared notebook — `Link-Apps.cmd`
Ask one app about something you did in another: *"In my other account, what did we decide about the menu?"*

- Your Code tab threads are saved as plain text on your PC, in `%USERPROFILE%\.prism\link`.
- Claude reads them **only when you ask**. Otherwise nothing is added to your chats, so it costs no usage.
- When it does read a note, that text becomes part of that chat, under that account.
- It covers Code tab threads run on this PC. It does not see normal chats or claude.ai projects.

### ⏱️ Usage meters — `Usage-Meters.cmd`
Small wheels right of the message box (Code tab) show your **other** accounts, so you know where you still have room. Hover for reset times.

- It costs **no usage**: each app writes down the numbers it already receives with a reply.
- So another account's number is as fresh as its last reply.
- If the ChatGPT app or Codex is on your PC, a **GPT** wheel appears too (its Codex limit). Click it to open ChatGPT.
- Needs a recent Claude app, one whose Claude Code supports mods.

## Good to know

- Claude Code's own settings, memory and plugins (`%USERPROFILE%\.claude`) are **shared** by all your apps.
- The tray icon and the logo inside the window stay orange. The taskbar icon and the shortcuts are coloured.
- Cowork may only run in one app at a time.
- Every open app uses its own memory (RAM).
- Each app needs its own account, and Anthropic's terms apply to each as usual.

## How it works

No patching, no copy of Claude, nothing downloaded from anywhere else.

- Each extra app is your installed `Claude.exe` started with its own data folder (`--user-data-dir`).
- The coloured icon is made on your PC from the logo inside your installed app. This repo ships no logo.
- Updates keep working: the shortcut looks up the current Claude version every time.
- Prism never reads, copies or moves a login.

## Remove

`Remove-Account.cmd` deletes an account's shortcuts. Its data stays in `%APPDATA%\Prism-<Name>` until you delete that folder. To switch an extra off, run `Link-Apps.cmd` or `Usage-Meters.cmd` and type `off`.

## Licence

[MIT](LICENSE). If Prism saved you a few hundred logins, a ⭐ helps others find it.
