# AND-Go desktop preview 0.1

[中文说明](README.md)

On Apple Silicon, double-click AND-Go.app in the project root. The build declares macOS 15 as its minimum and was tested on macOS 27.0. No web server or developer setup is required for the bundled app.

The first launch shows a fictional event across a website, a presentation slide and a campaign poster. Select a layer in the left tree, edit text or style on the right, then click away to commit. Use Shift-1 to fit, Shift-2 to focus, Space and drag to pan, Command-Z to undo and Shift-Command-Z to redo. The play control previews top-level objects.

Save an editable .fig copy with Command-S. Open a copy with Command-O. The editor keeps one local draft at `~/Library/Application Support/AND-Go/draft.json`. Separate projects need separate copies. Choose a frame before exporting PNG, SVG or PPTX. Effects, masks and clipping can cause rasterization. Original fonts may be required on the recipient's computer. Imported files are limited to 80 MB.

The digital employee panel uses a signed-in local Codex executable, preferring the copy bundled with ChatGPT. Sending a request uses the network and account quota. The request includes the role, brief and selected layer summaries, up to 100 visible unlocked nodes and 400 text characters per node. Use synthetic data until internal approval. With no selection, requests produce a new board proposal. Review before applying. Undo reverses a whole proposal.

This ad hoc signed build is for local evaluation. Production distribution needs signing, notarization and compatibility checks. Realtime multiplayer, team assets, enterprise access controls, persistent conversations, external agent access and video are future work.

## Development

Install Apple Command Line Tools and Node.js 24, then run from the project root.

```sh
npm ci
npm run desktop
./build/AND-Go.app/Contents/MacOS/AND-Go --verify
```

The test runs against a separate draft and writes to checks/. Append --agent-check for one live synthetic Codex request. Look for VERIFIED and inspect the exports. The native host is in desktop/main.swift. The editor, proposal validator and sample are in src/. Dependency notices ship in studio/ThirdPartyNotices.txt inside the app resources. The Chinese font license is in public/OFL.txt.
