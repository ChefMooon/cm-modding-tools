# Vision

<!-- vision: author-approved 2026-11-30 -->

`cm-modding-tools` exists so that Minecraft Java Edition mod developers can do small, fiddly modding jobs quickly in the browser.
It serves mod authors mid-workflow, and it turns their input (shapes placed in a viewport, imported Blockbench JSON, filled-in forms) into code and data they paste into their mod.
It owns exactly one thing: the translation from a modder's input to a ready-to-paste artifact, one focused tool at a time.

## Useful with no setup
Every tool works on first load, with no account, install or payment needed to use it.
Accounts and cloud sync may be offered as an optional addition, and a tool never requires them to do its job.
Project data stays under the user's control, whether it lives in the browser or in an optional synced account.

## Tools do one job and hand off
Each tool is a self-contained feature under its own folder and route.
A tool ends in output a modder can copy into their mod, such as Java shape code or datapack JSON.
Input may be visual, a file such as Blockbench JSON, or a form.
New tools of any of these kinds, including recipe and loot-table generators, fit.

## Fast to use mid-workflow
A tool is quick to start, works on a phone as well as a desktop, and serves repeat use with keyboard shortcuts and a compact layout.
Interface elements keep a stable size when their values change.

## Measured only anonymously
Usage may be measured with anonymous page-view analytics.
Measurement never identifies a person or reads project contents.

## Scope
It targets Minecraft Java Edition only, and does not produce Bedrock formats.
It is not a model editor: the collision builder does not grow UV editing, texturing or animation.
It is not a mod loader or a build tool.

A change aligns when it makes an existing tool faster or more exact for a Java mod author's task, or adds a tool that turns visual, file or form input into a paste-ready result.
A change should be resisted when it adds Bedrock output, when it turns a tool into a model editor, when a tool cannot be used without an account, or when analytics identify people or read project contents.
