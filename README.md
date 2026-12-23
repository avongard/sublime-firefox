# sublime-firefox
A Firefox extension that replaces new tab with sublime integration.

<img width="665" height="259" alt="image" src="https://github.com/user-attachments/assets/82d15d28-c126-4b57-8cd9-8df71dc43374" />

## Features

- Send it to a new Sublime tab
- Append it to an existing file (picked with the Windows file system)
- Read an existing file (picked with the Windows file system)
- Save it as a new file (also with the Windows file system)

## How it works

A browser extension can't talk to Sublime directly, so this project has two parts:

- The **Sublime plugin** runs a tiny local web server bound to `127.0.0.1` only.
- The **Firefox extension** replaces the new tab page and sends requests to that server, authenticated with a shared token.

## Requirements
 
- Windows (the instructions below use Windows paths and PowerShell)
- Firefox
- **Sublime Text 4** (the file system uses `sublime.open_dialog` / `sublime.save_dialog`, which don't exist in Sublime Text 3)
- 
## Repository layout
 
```
.
├── README.md
├── newtab_bridge.py      <-- Sublime Text plugin
└── extension/
    ├── manifest.json
    ├── newtab.html
    ├── newtab.js
    ├── theme.js
    └── config.js
```

## Setup
 
### 1. Pick a random string
 
The plugin and the extension must use the exact same string. Make one in PowerShell:
 
```powershell
-join ((48..57)+(65..90)+(97..122) | Get-Random -Count 40 | % {[char]$_})
```
 
Copy the output. You'll paste it in two places below.

### 2. Install the Sublime Text plugin
 
1. In Sublime Text, open **Preferences → Browse Packages…**, then open the `User` folder.
   (Typically `%APPDATA%\Sublime Text\Packages\User`.)
2. Copy `newtab_bridge.py` into that folder.
3. Open the copy and paste your string into the `TOKEN` line:
 
```python
TOKEN = "insert-token"
```
 
4. Save. Sublime loads the plugin automatically.
5. Open the Sublime console (**Ctrl+\`**) and check there are no errors.
 
### 3. Configure the extension
 
Open `extension/config.js` and paste the **same** string:
 
```javascript
const CONFIG = {
  BASE: "http://127.0.0.1:8765",
  TOKEN: "insert-string",
};
```
 
If you change `PORT` in the plugin, change the port in `BASE` too.

### 4. Load the extension in Firefox
 
1. Go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select `extension/manifest.json`.
4. Open a new tab.
 
Temporary add-ons are removed when Firefox restarts. See [Making it permanent](#making-it-permanent).

### 5. Quick test
 
With Sublime Text running, type something in the scratchpad and click **Send to new Sublime tab**. A new untitled tab with your text should appear in Sublime.

### Testing the plugin without the browser
 
From PowerShell:
 
```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8765/scratch" `
  -Method Post `
  -Headers @{ "X-Token" = "your-string" } `
  -ContentType "application/json" `
  -Body '{"text":"hello from powershell"}'
```
 
A new tab with that text should appear in Sublime.

## Making it permanent
 
Regular Firefox only keeps signed extensions installed across restarts.
 
1. Create a free account at [addons.mozilla.org](https://addons.mozilla.org/) and open the Developer Hub.
2. Zip the **contents** of the `extension/` folder (`manifest.json` must be at the root of the zip).
3. Submit it as **"On your own"** (self-distribution) so it isn't publicly listed.
4. Download the signed `.xpi` and drag it into Firefox to install.

## Notes
 
- The server listens on `127.0.0.1` only. Don't change it to `0.0.0.0`.
- Anyone who has the string can write files anywhere your user account can, via `/write`.
- The plugin sends `Access-Control-Allow-Origin: *`. To tighten it, replace `*` with your extension's origin (`moz-extension://<uuid>`, shown as the Internal UUID in `about:debugging`).

- This repo will maintain development.
- If there are any issues, please let me know.
- I hope you enjoy.
