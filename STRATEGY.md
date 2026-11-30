# CM Modding Tools Strategy

<!-- strategy: author-approved 2026-11-30 -->

Serves `VISION.md`.
The vision decides what is allowed; this file decides what is wanted now.

## Current focus

Make the Collision Box Builder faster and more reliable to use.
Develop an improved visual direction for the application.

## Bets

### Improve direct shape editing

Serves: "Fast to use mid-workflow".
Why now: The project hub identifies viewport movement and resizing as v0.1.1 work, and the backlog lists direct shape editing.
Done when: Users can move and resize shapes in the viewport, with the reported fast-drag and arrow-movement issues resolved or explicitly scoped.

### Improve the visual design

Serves: "Fast to use mid-workflow".
Why now: The owner identified an improved design style as active work, and the current design guide marks the existing visual direction as provisional.
Done when: An agreed visual direction is documented and applied to the application while preserving responsive, accessible, and stable interactions.

## Not now

Additional standalone utilities remain ideas until their priority and scope are chosen.
Directional shape generation remains deferred until its rotation behavior and output targets are decided.

## Change triggers

Revisit priorities when direct shape editing or the visual redesign is complete, or when user feedback reveals a more pressing builder problem.
Revisit additional tools and directional generation when their scope and priority are agreed.

## Current facts

The current application is a static browser-based React and TypeScript single-page app.
The Collision Box Builder is the current tool, with local project storage and JSON backup export.
The repository provides build and lint commands but no automated test script.

## Backlog

The project backlog is maintained separately.
