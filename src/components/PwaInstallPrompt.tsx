import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { track } from "@/lib/analytics";

interface BIPEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "sunpower-pwa-dismissed-at";
const REPROMPT_DAYS = 30;

const PwaInstallPrompt = () => {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dismissedAt = parseInt(localStorage.getItem(DISMISSED_KEY) || "0", 10);
    const recentlyDismissed = dismissedAt && (Date.now() - dismissedAt) < REPROMPT_DAYS * 86400000;
    if (recentlyDismissed) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
      setTimeout(() => { setOpen(true); track("PWA Install Shown"); }, 6000);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setOpen(false);
    setEvt(null);
  };

  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const choice = await evt.userChoice;
    if (choice.outcome === "accepted") track("PWA Install Accepted");
    setOpen(false);
    setEvt(null);
  };

  if (!open || !evt) return null;

  return (
    <div className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-6 sm:w-[360px] z-[9999] animate-in fade-in-0 slide-in-from-bottom-4 duration-300">
      <div className="bg-[#fffdf8] border border-[#17140f]/25 rounded-2xl shadow-2xl p-4 text-[#17140f] relative overflow-hidden">
        <button
          onClick={dismiss}
          className="absolute top-3 right-3 p-1 rounded-full text-[#6d665a] hover:text-[#17140f] hover:bg-[#f5f1e8] transition-colors border-none bg-transparent cursor-pointer"
          aria-label="Dismiss install prompt"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <div className="w-10 h-10 rounded-lg bg-[#e5452b]/10 border border-[#e5452b]/25 text-[#e5452b] flex items-center justify-center shrink-0">
            <Download className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-[#17140f] tracking-tight">Install SolarScan AI</div>
            <div className="text-xs text-[#6d665a] mt-1 leading-normal">
              Add to home screen — works offline with faster instant GIS spatial scans.
            </div>
            <div className="flex items-center gap-2 mt-4">
              <button
                onClick={install}
                className="flex-1 bg-[#e5452b] hover:bg-[#c9341c] text-white text-xs font-bold font-mono uppercase tracking-wider py-2.5 rounded-lg active:scale-95 transition-all border-none cursor-pointer"
              >
                Install App
              </button>
              <button
                onClick={dismiss}
                className="text-xs font-mono text-[#6d665a] hover:text-[#17140f] px-3 py-2 transition-colors cursor-pointer bg-transparent border-none"
              >
                Not Now
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PwaInstallPrompt;
