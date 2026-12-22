import { useTranslation } from "react-i18next";
import { Globe, Check } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { SUPPORTED_LANGS } from "@/i18n";
import { track } from "@/lib/analytics";

const LanguageSwitcher = ({
  className = "",
  align = "right",
  transparent = false,
}: { className?: string; align?: "left" | "right"; transparent?: boolean }) => {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = SUPPORTED_LANGS.find((l) => l.code === i18n.language.split("-")[0]) || SUPPORTED_LANGS[0];

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const change = (code: string) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("sunpower-lang-user-explicit", "true");
      localStorage.setItem("sunpower-lang", code);
    }
    i18n.changeLanguage(code);
    track("Language Changed", { lang: code });
    setOpen(false);
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => setOpen(!open)}
        className={`w-10 h-10 rounded-lg flex items-center justify-center active:scale-95 transition-all border cursor-pointer ${
          transparent
            ? "bg-[#fffdf8]/85 border-[#17140f]/20 text-[#17140f] hover:border-[#e5452b]"
            : "bg-[#fffdf8] border-[#17140f]/22 text-[#17140f] hover:bg-[#f5f1e8]"
        }`}
        aria-label="Change language"
        aria-expanded={open}
      >
        <Globe className="w-4 h-4 text-[#e5452b]" />
      </button>
      {open && (
        <div
          role="listbox"
          className={`absolute ${align === "left" ? "left-0" : "right-0"} mt-2 w-48 bg-[#fffdf8] border border-[#17140f]/22 rounded-xl shadow-xl p-1.5 overflow-hidden z-[2000] animate-in fade-in-0 slide-in-from-top-1 duration-150`}
        >
          {SUPPORTED_LANGS.map((l) => (
            <button
              key={l.code}
              role="option"
              aria-selected={l.code === current.code}
              onClick={() => change(l.code)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer border border-transparent ${
                l.code === current.code
                  ? "bg-[#e5452b]/10 text-[#c9341c] font-semibold border-[#e5452b]/25"
                  : "text-[#17140f] hover:bg-[#f5f1e8]"
              }`}
            >
              <div className="flex flex-col items-start">
                <span className="font-sans font-medium">{l.native}</span>
                <span className="text-[10px] font-mono text-[#6d665a]">{l.label}</span>
              </div>
              {l.code === current.code && <Check className="w-3.5 h-3.5 text-[#e5452b]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;
