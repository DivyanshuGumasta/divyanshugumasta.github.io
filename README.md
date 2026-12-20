# Divyanshu Gumasta — The Grey Archive

An interactive 3D portfolio. This is not a conventional scrolling website with a 3D background: the environment is the primary interface. Visitors drift through the world, look around, and interact with physical artefacts to discover the work.

## Run locally

No build step or package installation is required:

```bash
python3 -m http.server 8080
```

Open http://localhost:8080 in a modern browser with WebGL enabled.

## Controls

- **Drag** to look around the world.
- **Mouse wheel / touch swipe** to drift through the environment.
- **Down Arrow / Page Down** to approach the project pillar; **Up Arrow / Page Up** to drift back.
- **Click the pocket watch** to inspect the timeline. Scroll to rotate the dial beneath its fixed minute hand.
- **Click the painting** mounted on the pillar to inspect the project archive. Its miniature relief changes with each project; scroll, use the arrows, or select a marker to move between projects.
- **Click the astrolabe table** at the front-left of the painting pillar to inspect the skills and tools. Scroll to rotate its rings.
- **Approach the floating mirror** framed by the large distant ring. Its surface reflects the environment and a faceless visitor silhouette; a hovering screen beside it displays the About section. Click the mirror to turn it into a portal, then click the GitHub, LinkedIn, or Email threshold on its surface.
- **Escape / Return** to leave an artefact and return to the world.
- The page does not use document scrolling to move through conventional content sections.

## Files

| File | Responsibility |
|---|---|
| `index.html` | Minimal HUD, interaction panels, and application shell |
| `style.css` | HUD, inspector panels, responsive layout |
| `data.js` | Timeline and project information |
| `world.js` | Three.js environment, camera travel, artefacts, raycasting, and miniature project scenes |
| `game.js` | Interaction state, timeline readout, project pages, and accessible controls |

Three.js and GSAP are loaded from CDN. Geometry, fog layers, particles, and the project miniatures are created procedurally; no external 3D models or stock images are required.

## Experience direction

- A vast, restrained cosmos behind ancient monumental ruins, partially concealed by layered grey fog.
- A substantial, weathered stone table in the foreground.
- A pocket watch, a framed painting, an astrolabe table, and a mirror portal are physical objects, not HTML illustrations.
- The watch is a timeline instrument; the pillar painting reveals project-specific miniature reliefs.
- The astrolabe is a rotating index of skills and tools. The distant floating arch frames a reflective mirror, accompanied by a floating About screen; clicking the mirror turns it into a portal with clickable contact thresholds.
- The environment is the interface. Portfolio information appears when its corresponding artefact is inspected.
