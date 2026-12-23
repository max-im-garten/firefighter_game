# Working on this project

## Subtasks: use agents with a fitting model

Hand subtasks to agents, and choose the model for each one by how hard the task is:

- **Small, fast model:** clear, mechanical work. Finding code, running tests and reporting the results, taking screenshots, simple text changes.
- **Middle model:** normal, well-described work. One training level, one test bot, one drawing, updating the docs.
- **Strongest model:** hard work. Changes to the simulation, bugs without a known cause, design decisions, reviews of large changes.

Run agents at the same time when their tasks do not touch the same files. Give each one the files, the goal and how to check the result. Check their work before you commit it. Very small steps are quicker without an agent.

## Mobile version: paused

Do not work on the mobile version (touch controls, phone layout) for now. It will be picked up again later. New features only need keyboard, mouse and controller. Leave the existing touch code in place.

## Versions and the playtest branch

The version number is in `src/edition.js`. Raise it with every update of the game page and add a line to `CHANGELOG.md`. The branch `playtest` holds the stable version for playtesters: do not change it, or its page, unless asked. See `docs/RELEASES.md`.
