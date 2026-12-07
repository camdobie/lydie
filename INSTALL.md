# Installing this version of Lydie on a Mac

You build the app yourself from this code. It takes about 10 minutes the first time, and you only
type a few commands. No Apple account and no coding needed.

**You need:** a Mac with Apple silicon (M1 or newer; see  → About This Mac → Chip), about 3 GB
free, and an internet connection.

> Already have the official Lydie in Applications? This replaces it. Your notes are untouched:
> they stay in your own folder.

## 1. Open Terminal

Press **⌘ Space**, type **Terminal**, press **Return**. You paste each command below into this
window and press **Return**. Wait for one to finish (the cursor comes back) before the next.

## 2. Install Apple's developer tools

```bash
xcode-select --install
```

A window appears: click **Install** and wait until it says it's done (a few minutes). If Terminal
says they're *already installed*, that's fine; carry on.

## 3. Install Bun

Bun is what builds the app.

```bash
curl -fsSL https://bun.sh/install | bash
```

Then **quit Terminal (⌘ Q) and open it again**, so it finds Bun.

## 4. Download Lydie

```bash
git clone https://github.com/camdobie/lydie.git ~/lydie
```

This puts the code in a folder called `lydie` in your home folder.

## 5. Build and install it

```bash
cd ~/lydie && bun install && ./scripts/install-local-mac.sh
```

This takes 5–10 minutes and prints a lot; that's normal. When it's done it says
`Installed /Applications/Lydie.app` and opens Lydie. Choose **Open folder** and pick the folder
your notes are in (an Obsidian vault works), or make a new one.

### The keychain question

Lydie keeps its settings secure in your Mac's keychain. Sometimes, mostly after an update, macOS
asks: *"Lydie wants to use your confidential information stored in 'Lydie Safe Storage'"*. Type
your Mac's login password and click **Always Allow**. That's expected; it's your own copy of Lydie
asking for its own settings.

## Updating later

When there's a new version:

```bash
cd ~/lydie && git pull && bun install && ./scripts/install-local-mac.sh
```

After an update, expect the keychain question once (see above).

**Optional:** if macOS keeps asking at *every* start rather than once, give your builds a fixed
signature. Do this once:

1. Open **Keychain Access** (⌘ Space, type *Keychain Access*).
2. In the menu bar: **Keychain Access → Certificate Assistant → Create a Certificate…**
3. Name: `Lydie Local Signing` (exactly). Identity Type: **Self-Signed Root**. Certificate Type:
   **Code Signing**. Click **Create**, then **Done**.
4. Run the update command again. It finds the certificate and says `Signed with Lydie Local Signing`.

## If something goes wrong

- **`bun: command not found`**: quit and reopen Terminal (step 3), then try again.
- **`xcrun: error` or `could not build native/…`**: step 2 didn't finish. Run it again.
- **`fatal: destination path '…/lydie' already exists`**: you've downloaded it before. Skip
  step 4 and use the *Updating later* command instead.
- **Anything else**: copy the last 20 or so lines Terminal printed and send them to me.

## Removing it

Drag **Lydie** from Applications to the Bin, and delete the `lydie` folder in your home folder.
Your notes folder is not touched.

## Good to know

- The **Map view** and **place suggestions** use Apple Maps: what you type in a Location
  property is sent to Apple, as when you search in the Maps app.
- This is a personal version of [Lydie](https://github.com/lydiehq/lydie), an app in alpha. Keep
  backups of your notes.
