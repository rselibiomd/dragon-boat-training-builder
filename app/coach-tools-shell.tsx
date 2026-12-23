"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "./icons";
import LakeScene from "./lake-scene";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const TOOLS = [
  { id: "stroke", icon: "stroke", name: "Stroke Review", summary: "Review paddler video, mark the stroke phases and write clear feedback." },
  { id: "training", icon: "practice", name: "Training Builder", summary: "Plan a complete practice around the season, the crew and what you are seeing." },
  { id: "boats", icon: "boat", name: "Boat Planner", summary: "Seat the crew by side, weight and role, then print the lineup." },
] as const;

const STROKE_REVIEW_PATH = "/dragonboat-stroke-coach/";

function clickModule(label: "Training Builder" | "Boat Planner") {
  const attempt = () => {
    const button = [...document.querySelectorAll<HTMLButtonElement>(".module-nav button")]
      .find((item) => item.textContent?.trim() === label);
    if (button) {
      button.click();
      return true;
    }
    return false;
  };

  if (attempt()) return;
  window.setTimeout(attempt, 120);
  window.setTimeout(attempt, 450);
}

function hideLegacyClubLogos() {
  document.querySelectorAll<HTMLElement>(".brand-logo-frame").forEach((element) => {
    element.style.display = "none";
  });
}

export default function CoachToolsShell() {
  const [open, setOpen] = useState(true);
  const [strokeOpen, setStrokeOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installMessage, setInstallMessage] = useState("");
  const [standalone, setStandalone] = useState(false);

  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const strokeReviewUrl = useMemo(() => {
    if (typeof window === "undefined") return STROKE_REVIEW_PATH;
    return `${window.location.origin}${STROKE_REVIEW_PATH}`;
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incomingReview = params.get("from") === "stroke-review" || params.has("strokeReview");
    const requestedTool = params.get("tool");

    if (incomingReview || requestedTool === "training") {
      setOpen(false);
      clickModule("Training Builder");
    } else if (requestedTool === "boats") {
      setOpen(false);
      clickModule("Boat Planner");
    } else if (requestedTool === "stroke") {
      setOpen(false);
      setStrokeOpen(true);
    }

    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setStandalone(isStandalone);

    const installHandler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", installHandler);

    const brandHandler = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(".brand-button")) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setStrokeOpen(false);
      setOpen(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    document.addEventListener("click", brandHandler, true);

    hideLegacyClubLogos();
    const logoObserver = new MutationObserver(hideLegacyClubLogos);
    logoObserver.observe(document.body, { childList: true, subtree: true });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${basePath}/sw.js`).catch(() => {});
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", installHandler);
      document.removeEventListener("click", brandHandler, true);
      logoObserver.disconnect();
    };
  }, [basePath]);

  const openTool = (tool: "training" | "boats" | "stroke") => {
    setOpen(false);
    if (tool === "stroke") {
      setStrokeOpen(true);
      return;
    }
    setStrokeOpen(false);
    clickModule(tool === "training" ? "Training Builder" : "Boat Planner");
  };

  const openHome = () => {
    setStrokeOpen(false);
    setOpen(true);
  };

  const installApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallMessage("KDBC Coach Tools is being installed.");
        setInstallPrompt(null);
      }
      return;
    }

    const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isiOS) {
      setInstallMessage("On iPhone or iPad: open this page in Safari, tap Share, then choose Add to Home Screen.");
    } else {
      setInstallMessage("In Chrome, use the Install icon in the address bar or open the browser menu and choose Install KDBC Coach Tools.");
    }
  };

  return (
    <>
      <div className={`coach-tools-home ${open ? "open" : ""}`} aria-hidden={!open}>
        <header className="coach-tools-hero">
          <LakeScene />
          <div className="coach-tools-hero-copy">
            <p>Kingston Dragonboat Club</p>
            <h1>Coach Tools</h1>
          </div>
          {!standalone && (
            <button className="coach-tools-install" type="button" onClick={installApp}>
              Install app
            </button>
          )}
        </header>
        <div className="coach-tools-home-inner">
          {installMessage && <p className="coach-tools-install-message" role="status">{installMessage}</p>}
          <main className="coach-tools-launch-grid">
            {TOOLS.map((tool) => (
              <button className="coach-tool-card" key={tool.id} type="button" onClick={() => openTool(tool.id)}>
                <span className="coach-tool-icon"><Icon name={tool.icon} /></span>
                <span className="coach-tool-copy">
                  <strong>{tool.name}</strong>
                  <span>{tool.summary}</span>
                </span>
                <Icon name="arrow" />
              </button>
            ))}
          </main>
          <section className="coach-tools-flow" aria-label="KDBC coaching workflow">
            <h2>Fix the biggest limiter first</h2>
            <p>Build stability and technique before endurance, power and speed. Timing stays a quality standard throughout.</p>
          </section>
          <footer className="coach-tools-home-footer">Your reviews, practices and rosters stay in this browser.</footer>
        </div>
      </div>

      {strokeOpen && (
        <div className="coach-tools-stroke-workspace">
          <header>
            <button type="button" onClick={openHome}>← Coach Tools</button>
            <strong>Stroke Review</strong>
            <a href={strokeReviewUrl} target="_blank" rel="noreferrer">Open separately</a>
          </header>
          <iframe
            src={strokeReviewUrl}
            title="KDBC Dragonboat Stroke Review"
            allow="fullscreen"
            allowFullScreen
          />
        </div>
      )}
    </>
  );
}
