(function () {
  "use strict";

  const data = window.ARCHIVE_DATA;
  const world = window.ArchiveWorld;
  let projectIndex = 0;
  let lastFocused = null;

  const byId = (id) => document.getElementById(id);
  const projects = data.projects;

  function setPanel(panel, open) {
    if (!panel) return;
    panel.classList.toggle("is-open", open);
    panel.setAttribute("aria-hidden", String(!open));
  }

  function updateTimeline(slot) {
    const item = data.timeline.find(entry => entry.slot === slot) || data.timeline[0];
    byId("watch-time").textContent = String(slot).padStart(2, "0");
    byId("watch-date").textContent = item.date;
    byId("watch-event").textContent = item.title;
    byId("watch-description").textContent = item.body;
  }

  function updateProject(index) {
    projectIndex = (index + projects.length) % projects.length;
    const project = projects[projectIndex];

    byId("project-count").textContent = String(projectIndex + 1).padStart(2, "0") + " / " + String(projects.length).padStart(2, "0");
    byId("painting-title").textContent = project.title;
    byId("painting-subtitle").textContent = project.subtitle;

    const description = byId("painting-description");
    description.replaceChildren(...project.description.map(line => {
      const p = document.createElement("p");
      p.textContent = line;
      return p;
    }));

    const stack = byId("painting-stack");
    stack.replaceChildren(...project.stack.map(item => {
      const span = document.createElement("span");
      span.textContent = item;
      return span;
    }));

    const dots = Array.from(document.querySelectorAll(".project-dot"));
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === projectIndex);
      dot.setAttribute("aria-pressed", String(i === projectIndex));
      dot.setAttribute("aria-label", "Show " + projects[i].title);
    });

    world.showProject(projectIndex);
  }

  function buildProjectDots() {
    const host = byId("project-dots");
    host.replaceChildren();
    projects.forEach((project, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "project-dot";
      dot.setAttribute("aria-label", "Show " + project.title);
      dot.addEventListener("click", () => updateProject(index));
      host.appendChild(dot);
    });
  }

  function showMode(mode) {
    const isWatch = mode === "watch";
    const isPainting = mode === "painting";
    const isAstrolabe = mode === "astrolabe";
    const watchPanel = byId("watch-panel");
    const paintingPanel = byId("painting-panel");
    const astrolabePanel = byId("astrolabe-panel");
    const controls = byId("controls-hint");
    const travel = document.querySelector(".travel-indicator");
    const intro = byId("intro-mark");
    const prompt = byId("object-prompt");
    lastFocused = document.activeElement;

    setPanel(watchPanel, isWatch);
    setPanel(paintingPanel, isPainting);
    setPanel(astrolabePanel, isAstrolabe);
    controls.classList.toggle("is-hidden", mode !== "world");
    travel.style.opacity = mode === "world" ? ".7" : "0";
    prompt.classList.remove("visible");
    intro.classList.toggle("is-dimmed", mode !== "world" || world.travel > .035);

    if (mode === "watch") {
      updateTimeline(world.timelineSlot);
      window.setTimeout(() => byId("watch-panel").querySelector("[data-close]").focus(), 420);
    } else if (mode === "painting") {
      updateProject(projectIndex);
      window.setTimeout(() => byId("painting-panel").querySelector("[data-close]").focus(), 420);
    } else if (mode === "astrolabe") {
      window.setTimeout(() => byId("astrolabe-panel").querySelector("[data-close]").focus(), 420);
    } else if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus({ preventScroll: true });
    }
  }

  function showReturnNotice() {
    const notice = byId("return-notice");
    notice.classList.add("show");
    window.clearTimeout(showReturnNotice.timer);
    showReturnNotice.timer = window.setTimeout(() => notice.classList.remove("show"), 1900);
  }

  function stepProject(delta) {
    updateProject(projectIndex + delta);
  }

  document.addEventListener("DOMContentLoaded", () => {
    buildProjectDots();
    updateProject(0);

    // The YouTube player is created only after the visitor requests playback.
    // It stays visible with native controls and attribution while active.
    const ambientButton = byId("ambient-toggle");
    const ambientLabel = byId("ambient-toggle-label");
    const ambientHost = byId("ambient-player");
    let ambientPlayer = null;
    let ambientLoading = false;
    let youtubeApiPromise = null;

    function setAmbientButton(playing, label) {
      ambientButton.setAttribute("aria-pressed", String(playing));
      ambientLabel.textContent = label || (playing ? "AMBIENCE ON" : "AMBIENCE OFF");
      ambientButton.disabled = false;
    }

    function loadYouTubeApi() {
      if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
      if (youtubeApiPromise) return youtubeApiPromise;
      youtubeApiPromise = new Promise((resolve, reject) => {
        const previousReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (typeof previousReady === "function") previousReady();
          resolve(window.YT);
        };
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.onerror = reject;
        document.head.appendChild(script);
      });
      return youtubeApiPromise;
    }

    async function turnAmbientOn() {
      if (ambientLoading) return;
      ambientHost.hidden = false;
      ambientLoading = true;
      ambientButton.disabled = true;
      ambientLabel.textContent = "LOADING PLAYER";
      try {
        const YT = await loadYouTubeApi();
        if (ambientPlayer) {
          ambientPlayer.playVideo();
          ambientLoading = false;
          ambientButton.disabled = false;
          return;
        }
        ambientPlayer = new YT.Player("ambient-youtube-player", {
          width: "320",
          height: "200",
          videoId: "Uk5zngU-aAE",
          playerVars: {
            autoplay: 1,
            controls: 1,
            loop: 1,
            playlist: "Uk5zngU-aAE",
            playsinline: 1,
            rel: 0,
            origin: window.location.origin
          },
          events: {
            onReady: event => {
              ambientLoading = false;
              ambientButton.disabled = false;
              event.target.setVolume(35);
              event.target.playVideo();
              setAmbientButton(false, "PRESS PLAY IN PLAYER");
            },
            onStateChange: event => {
              if (event.data === YT.PlayerState.PLAYING) {
                setAmbientButton(true, "AMBIENCE ON");
              } else if (event.data === YT.PlayerState.PAUSED) {
                setAmbientButton(false, "AMBIENCE OFF");
                ambientHost.hidden = true;
              } else if (event.data === YT.PlayerState.ENDED) {
                setAmbientButton(false, "AMBIENCE OFF");
              }
            },
            onError: () => {
              ambientLoading = false;
              ambientHost.hidden = true;
              setAmbientButton(false, "PLAYER UNAVAILABLE");
            }
          }
        });
      } catch (error) {
        ambientLoading = false;
        ambientHost.hidden = true;
        setAmbientButton(false, "PLAYER UNAVAILABLE");
      }
    }

    ambientButton.addEventListener("click", () => {
      if (ambientLoading) return;
      if (ambientPlayer && ambientPlayer.getPlayerState() === window.YT.PlayerState.PLAYING) {
        ambientPlayer.pauseVideo();
        ambientHost.hidden = true;
      } else {
        turnAmbientOn();
      }
    });



    byId("project-prev").addEventListener("click", () => stepProject(-1));
    byId("project-next").addEventListener("click", () => stepProject(1));
    document.querySelectorAll("[data-close]").forEach(button => {
      button.addEventListener("click", () => world.leaveInspection());
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && world.mode !== "world") {
        world.leaveInspection();
      }
      if (world.mode === "painting" && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
        stepProject(event.key === "ArrowRight" ? 1 : -1);
      }
      if (world.mode === "watch" && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        const slot = world.timelineSlot;
        world.setTimelineSlot(slot === 12 ? (event.key === "ArrowDown" ? 1 : 11) : (slot + (event.key === "ArrowDown" ? 1 : 11)) % 12 || 12);
      }
    });

    window.addEventListener("archive:mode", e => {
      showMode(e.detail.mode);
      if (e.detail.mode === "world") showReturnNotice();
    });
    window.addEventListener("archive:timeline", e => updateTimeline(e.detail.slot));
    window.addEventListener("archive:project", e => updateProject(e.detail.index));
    window.addEventListener("archive:project-step", e => stepProject(e.detail.delta));

    const started = world && world.init();
    const loading = byId("loading-screen");
    if (!started) {
      byId("webgl-fallback").hidden = false;
      loading.classList.add("is-gone");
    } else {
      window.setTimeout(() => loading.classList.add("is-gone"), 950);
    }
  });
})();