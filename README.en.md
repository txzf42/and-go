# AND-Go 0.2 for Mac

[中文说明](README.md)

Double-click AND-Go.app in the project root on an Apple Silicon Mac running macOS 15 or later. The app runs without a web server. This build has an ad hoc signature and has not been notarized.

## Using the studio

- Open the design open day project to edit a website, slide and poster on one canvas. Select a layer on the left, change its text, layout, gradient or appearance on the right. Use Shift-1 to fit, Shift-2 to focus and Space-drag to pan.
- Select a creation type on Home. Open a template to create a copy or use Quick Remix in the library to edit short text and solid colors across first-page frames. Locked content and instances are skipped. Replacing rich text uses a uniform style.
- Use the employee directory to configure a role, its default skill and instructions. Import text-only skills or write new ones. Send a brief to a signed-in local Codex installation. Shift-Return inserts a line break. With selected layers, request changes. Without a selection, request up to six new frames and sixty new layers in one proposal. Inspect each proposal before applying. Command-Z undoes the batch.
- The plus button in the composer offers four offline tools for inspection, integer positioning, accent replacement and mixed-language spacing. Model calls use the network and account quota. Review any input for confidentiality. Prompts include your request, role, skill, brand guidance, recent message summaries, optional text attachment and up to a hundred visible unlocked node summaries. The app does not transmit the project file or images as input.

## Files

The local workspace lives at `~/Library/Application Support/AND-Go/Workspace`. A first run migrates a copy of the 0.1 draft. Back up the directory with the application closed. Switching documents resets undo history. Keep milestones in the version menu. Restoring a milestone produces a copy. Chats and local versions stay on this machine.

Use Command-K to search Home, Command-S to save a .fig copy and Command-O to import files up to 80 MB. Command-E exports a PNG, SVG, ZIP of individual PNGs, image-based PDF or PPTX with editable text and basic shapes where supported. Complex effects and clipping may become images. Team sync, enterprise permissions, third-party agent plugins and video production are outside this build.

## Development

Install Apple Command Line Tools and Node.js 24, then run from the project root.

```sh
npm ci
npm run desktop
./build/AND-Go.app/Contents/MacOS/AND-Go --verify
```

The isolated verification suite writes to checks. Append --agent-check to submit three synthetic tasks to your signed-in Codex account. Third-party notices ship within studio/ThirdPartyNotices.txt. Font licensing is in public/OFL.txt.
