# The Grey Archive — Project Direction

## Non-negotiable design premise

This is a game-like interactive 3D world that happens to be a portfolio. Do not turn it into a normal website with a 3D canvas behind scrolling sections. The world itself is the interface, and objects in the world are how the visitor discovers information.

## The opening world

- Deep, restrained cosmos with distant celestial forms.
- Monumental ancient architecture, broken arches, bridges, pillars, floating stone, and large changes of scale.
- Dense, layered grey fog that hides parts of the structures at different distances.
- A weathered stone table in the foreground.
- A recognisable antique pocket watch and a physical return artefact on the table.
- A separate pillar deeper in the world carries a framed painting and a small information plaque beneath it.
- There is no human avatar. The traveller is the floating About Me display itself: a framed, readable information panel that moves through the world along the same staged journey as the camera.
- The floating About display is the traveller. It moves from the painting area, past the neighbouring pillar, through the arch and by the astrolabe, then stops on the near side of the mirror facing its surface. At the final viewpoint, the mirror reveals that the traveller is only this floating About Me section.
- The large floating ring in the right/back ruins is the mirror frame. Clicking the reflective surface transforms it into the contact portal.
- The astrolabe table belongs on the floating stone platform to the right/back of the painting pillar (the platform highlighted in the user's green-marked reference), not beside the pillar at the front-left.
- The camera's drift route is deliberately staged: painting → neighbouring pillar beside the painting → through the distant arch → astrolabe platform → just below the mirror looking up at it.
- Lighting and composition matter more than filling the scene with objects.

## Interaction model

- The visitor can look around and drift through the environment.
- Clicking a physical artefact moves the camera into an inspection view.
- The pocket watch is the timeline. The dial rotates in response to scroll while the minute hand remains fixed. Its markers reveal milestones.
- A Down Arrow / Page Down press approaches the project pillar; Up Arrow / Page Up moves back.
- The pillar painting opens an inspection view and presents projects as distinct miniature 3D reliefs within its frame. The selected project has a readable explanation in a bottom information panel; the plaque remains a physical part of the pillar.
- Escape, a return control, or a physical return artefact brings the visitor back to the environment.
- Objects are not decorative cards. Their 3D presence, camera framing, and interactions are central.
- Keep controls discoverable without covering the world in web UI.

## Avoid

- Conventional page sections driven by document scroll.
- A 3D background behind ordinary cards.
- Flat CSS illustrations in place of interactive 3D artefacts.
- Generic rounded project cards, neon cyberpunk, saturated galaxy gradients, heavy glassmorphism, or random primitive clutter.
- Placeholder project details, invented metrics, or unsupported employment claims.

## Professional usability

- Keep the name, role, projects, timeline, toolkit, education, recognition, and contact discoverable.
- Use clear readable text when an artefact is inspected.
- Support mouse, touch, keyboard navigation, reduced motion, and a WebGL fallback.
- Keep external GitHub, LinkedIn, and email links available.
- The scene must remain understandable to someone who has never played a game.

## Architecture

- `world.js`: Three.js scene, camera, geometry, raycasting, physical artefacts, and miniature project worlds.
- `data.js`: factual portfolio data only.
- `game.js`: UI state and interactions.
- `style.css`: HUD and inspector presentation.
- `index.html`: accessible application shell.

Keep the experience flexible. The first implementation is an experiment to establish the core interaction language, not a final locked art direction.
