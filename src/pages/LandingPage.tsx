import React from "react";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Menu,
  X,
  ArrowRight,
  ChevronDown,
  Search,
  Check,
  Minus,
  Plus,
  Instagram,
  Linkedin,
  Twitter,
  Cpu,
  Play,
  Brain,
} from "lucide-react";
import {
  AIIcon,
  SunPulseIcon,
  ChartIcon,
  LocationPinIcon,
  ZapIcon,
  FileIcon,
} from "@/components/ui/animated-state-icons";
import { CTASection } from "@/components/ui/cta-with-glow";
import { ParallaxComponent } from "@/components/ui/parallax-scrolling";
import { Header } from "@/components/ui/header-3";
import { DesignStudioShowcase } from "@/components/marketplace/DesignStudioShowcase";
import { MarketplaceSections } from "@/components/marketplace/MarketplaceSections";


const LandingPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [platformOpen, setPlatformOpen] = useState(false);
  const [heroSearchQuery, setHeroSearchQuery] = useState("");
  const [activeSection, setActiveSection] = useState("");
  const [showMobileCta, setShowMobileCta] = useState(false);

  const progressBarRef = useRef<HTMLDivElement>(null);
  const platformRef = useRef<HTMLDivElement>(null);

  // Rotating placeholder typing effect for Hero search
  const placeholders = [
    "Enter your address, city, or pincode...",
    "Try 'Kothrud, Pune'...",
    "Try 'Indiranagar, Bangalore'...",
    "Try 'Connaught Place, Delhi'...",
    "Try 'Gachibowli, Hyderabad'...",
    "Try 'Andheri, Mumbai'..."
  ];
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [currentPlaceholder, setCurrentPlaceholder] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [typingSpeed, setTypingSpeed] = useState(80);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const fullText = placeholders[placeholderIndex];

    if (!isDeleting) {
      timer = setTimeout(() => {
        setCurrentPlaceholder(fullText.substring(0, currentPlaceholder.length + 1));
        setTypingSpeed(80);
      }, typingSpeed);

      if (currentPlaceholder === fullText) {
        timer = setTimeout(() => {
          setIsDeleting(true);
        }, 2500);
      }
    } else {
      timer = setTimeout(() => {
        setCurrentPlaceholder(fullText.substring(0, currentPlaceholder.length - 1));
        setTypingSpeed(40);
      }, typingSpeed);

      if (currentPlaceholder === "") {
        setIsDeleting(false);
        setPlaceholderIndex((prev) => (prev + 1) % placeholders.length);
      }
    }

    return () => clearTimeout(timer);
  }, [currentPlaceholder, isDeleting, placeholderIndex]);

  // SEO
  useEffect(() => {
    document.title = "SolarScan AI - India's Rooftop Solar Potential Estimator";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute("content", "SolarScan AI maps your rooftop solar potential with satellite-precision, instantly computing grid savings, panel geometry layouts, and PM scheme subsidies.");
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (platformRef.current && !platformRef.current.contains(e.target as Node)) {
        setPlatformOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Scroll tracking (Optimized to prevent frequent React re-renders)
  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      
      setIsScrolled((prev) => {
        const next = y > 50;
        return prev === next ? prev : next;
      });

      setShowMobileCta((prev) => {
        const next = y > 300;
        return prev === next ? prev : next;
      });

      if (progressBarRef.current) {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docHeight > 0 ? Math.min(1, y / docHeight) : 0;
        progressBarRef.current.style.width = `${progress * 100}%`;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);


  // Active section tracking for nav
  useEffect(() => {
    const sectionIds = ["technology", "about", "workflow", "faq"];
    const observers: IntersectionObserver[] = [];
    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setActiveSection(id); },
        { threshold: 0.3 }
      );
      obs.observe(el);
      observers.push(obs);
    });
    return () => observers.forEach((o) => o.disconnect());
  }, []);

  // Scroll reveal (Optimized with positive rootMargin to trigger fade-in before entering viewport)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("is-visible");
        });
      },
      { threshold: 0.01, rootMargin: "0px 0px 100px 0px" }
    );
    const elements = document.querySelectorAll(
      ".reveal-on-scroll, .slide-in-left, .slide-in-right, .grow-line, .reveal-scale"
    );
    elements.forEach((el) => observer.observe(el));
    return () => elements.forEach((el) => observer.unobserve(el));
  }, []);

  const handleHeroSearch = () => {
    if (heroSearchQuery.trim()) {
      navigate(`/map?q=${encodeURIComponent(heroSearchQuery.trim())}`);
    }
  };

  const isNavActive = isScrolled || mobileMenuOpen;

  const sectionLabels: Record<string, string> = {
    technology: "Technology",
    about: "Architecture",
    workflow: "Process",
    faq: "FAQ",
  };

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased selection:bg-[#FF6600]/20 selection:text-slate-900 overflow-x-clip">

      {/* ── Nav ──────────────────────────────────────────────── */}
      <Header />

      {/* ── Hero — Sunlit Architectural Daylight Hero ─────────── */}
      <section
        id="hero"
        className="relative flex min-h-screen flex-col justify-center items-center text-center overflow-hidden bg-[#FAF9F6]"
        style={{ minHeight: "100dvh" }}
        aria-label="Hero — Calculate Your Solar Potential"
      >
        <div id="hero-bg" className="absolute inset-0 z-0">
          <img
            src="/hero-bg.webp"
            alt="Sunlit Rooftop Landscape"
            className="w-full h-full object-cover object-[center_60%] md:object-center opacity-20 saturate-125"
          />
          <div
            className="absolute inset-0 z-10"
            style={{
              background:
                "radial-gradient(circle at 50% 22%, rgba(255, 138, 61, 0.16), transparent 52%), radial-gradient(circle at 82% 72%, rgba(16, 185, 129, 0.10), transparent 45%), linear-gradient(to bottom, rgba(250, 249, 246, 0.78) 0%, rgba(250, 249, 246, 0.62) 55%, #FAF9F6 100%)",
            }}
          />
        </div>


        <div
          id="hero-content"
          className="relative z-10 max-w-5xl mx-auto px-5 md:px-6 w-full flex flex-col items-center justify-center h-full pb-20 md:pb-0 pt-16"
        >

          <h1 className="text-[2.5rem] leading-[1.12] sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight mb-6 md:mb-8 animate-fade-in-up font-display text-slate-900">
            {t("landing.heroHeading1")}<br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF5E00] to-amber-500 italic font-semibold block md:inline mt-2 md:mt-0">
              {" "}{t("landing.heroHeadingHighlight")}
            </span>
          </h1>

          <p className="text-base md:text-xl text-slate-600 max-w-xl md:max-w-2xl mx-auto mb-10 md:mb-12 font-normal leading-relaxed px-4 text-balance animate-fade-in-up" style={{ animationDelay: "100ms" }}>
            Generate your own power and claim up to <strong className="text-emerald-700 font-semibold">₹78,000 in national subsidies</strong>. No engineering degrees or manual grid utility rate sheets required.
          </p>

          {/* Elevated Sunlit Search Box Container */}
          <div
            className="relative w-full max-w-xl mx-auto mb-8 animate-fade-in-up"
            style={{ animationDelay: "200ms" }}
          >
            {/* Ambient warm aura */}
            <div
              className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-[#FF6600]/20 via-amber-400/15 to-emerald-500/20 blur-xl opacity-80 pointer-events-none"
              aria-hidden="true"
            />
            
            <div className="relative w-full p-2 bg-white border border-slate-200/90 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-0 shadow-[0_20px_50px_rgba(15,23,42,0.10)] focus-within:border-[#FF6600] focus-within:ring-2 focus-within:ring-[#FF6600]/20 transition-all duration-300">
              <div className="flex items-center flex-1 min-w-0">
                <Search className="w-5 h-5 text-[#FF6600] ml-3 shrink-0" />
                <input
                  type="text"
                  placeholder={currentPlaceholder}
                  value={heroSearchQuery}
                  onChange={(e) => setHeroSearchQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleHeroSearch(); }}
                  aria-label="Enter your address, city, or pincode"
                  className="flex-1 min-w-0 bg-transparent border-none outline-none px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 font-sans"
                />
              </div>
              <button
                type="button"
                onClick={handleHeroSearch}
                className="btn-primary bg-gradient-to-r from-[#FF6600] to-amber-500 text-white hover:brightness-105 active:scale-[0.98] w-full sm:w-auto justify-center px-6 h-11 text-xs rounded-xl font-bold transition-all shrink-0 border-none cursor-pointer shadow-lg shadow-[#FF6600]/25 flex items-center gap-2 whitespace-nowrap"
              >
                <span>{t("landing.heroSearchCta")}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 mb-7 animate-fade-in-up" style={{ animationDelay: "225ms" }}>
            <button
              type="button"
              onClick={() => navigate("/my-scans")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 h-10 text-xs font-semibold text-slate-700 shadow-xs hover:border-slate-400 hover:text-slate-900 active:scale-[0.98] transition-all cursor-pointer"
            >
              View Saved Quote
            </button>
            <button
              type="button"
              onClick={() => navigate("/get-started")}
              className="inline-flex items-center gap-2 rounded-xl border border-[#FF6600]/35 bg-orange-50 px-5 h-10 text-xs font-bold text-[#EA580C] hover:bg-[#FF6600] hover:text-slate-900 active:scale-[0.98] transition-all cursor-pointer"
            >
              Design My Solar System <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-slate-600 animate-fade-in-up" style={{ animationDelay: "250ms" }}>
            <span className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#FF6600] shrink-0" />
              {t("landing.trustScan")}
            </span>
            <span className="hidden sm:block w-px h-3 bg-slate-300" />
            <span className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {t("landing.trustSubsidy")}
            </span>
            <span className="hidden sm:block w-px h-3 bg-slate-300" />
            <span className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {t("landing.trustNoSignup")}
            </span>
          </div>
        </div>

        {/* Scroll cue */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1 opacity-50 animate-bounce">
          <div className="w-px h-6 bg-slate-400" />
          <ChevronDown className="w-4 h-4 text-slate-600" />
        </div>
      </section>

      <DesignStudioShowcase />

      <MarketplaceSections />

      <ParallaxComponent />

      {/* ── Content ──────────────────────────────────────────── */}
      <main className="bg-[#FAF9F6]">

        {/* ── Data Standards Strip ─────────────────────────── */}
        <section className="border-b border-slate-200/70 py-14 bg-[#FAF9F6] text-center">
          <div className="max-w-[1200px] mx-auto px-6">
            <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.2em] mb-8">
              {t("landing.dataSectionLabel")}
            </p>
            <div className="flex flex-wrap justify-center items-center gap-x-12 gap-y-5">
              <span className="font-mono font-bold text-sm tracking-wider text-slate-700">NASA POWER API</span>
              <span className="w-px h-4 bg-white/15 hidden sm:block" />
              <span className="font-mono text-sm text-slate-500">ISRO Bhuvan</span>
              <span className="w-px h-4 bg-white/15 hidden sm:block" />
              <span className="font-mono font-bold text-sm text-[#FFAA00] tracking-[0.14em]">SOLARSCAN AI</span>
              <span className="w-px h-4 bg-white/15 hidden sm:block" />
              <span className="font-mono text-sm text-slate-600 uppercase">MSEDCL Rates</span>
              <span className="w-px h-4 bg-white/15 hidden sm:block" />
              <span className="font-mono text-sm text-slate-500">BESCOM Tariff</span>
            </div>
          </div>
        </section>

        {/* ── SolarNet Technology ──────────────────────────── */}
        <section className="py-24 md:py-36 bg-[#FAF9F6] border-b border-slate-200/70 relative overflow-hidden reveal-on-scroll" id="technology">
          <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "radial-gradient(ellipse at 80% 50%, rgba(255,102,0,0.05) 0%, transparent 55%)" }} />
          
          <style>{`
            @keyframes flowLine {
              0% { transform: translateX(-120%); }
              100% { transform: translateX(600%); }
            }
            .animate-flow-line {
              animation: flowLine 3s cubic-bezier(0.4, 0, 0.2, 1) infinite;
            }
          `}</style>

          <div className="max-w-[1200px] mx-auto px-6 flex flex-col lg:flex-row gap-16 items-center justify-between relative z-10">
            <div className="w-full lg:w-[35%] flex flex-col gap-3 slide-in-left">
              {/* Plain text label — no capsule */}
              <p className="text-[#FF6600] font-mono text-[11px] uppercase tracking-[0.2em]">{t("landing.techLabel")}</p>
              <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mt-2 tracking-tight">
                {t("landing.techHeading").replace(".", "")}<span className="text-[#FF6600] font-extrabold">.</span>
              </h2>
              
              {/* Animated scanner/data lines */}
              <div className="mt-8 space-y-3.5 relative">
                {[
                  100, 82, 64, 46, 30, 16
                ].map((w, i) => (
                  <div key={i} className="relative h-px bg-slate-100 overflow-hidden" style={{ width: `${w}%` }}>
                    <div 
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-transparent via-[#FF6600]/65 to-transparent w-24 h-full animate-flow-line"
                      style={{
                        animationDelay: `${i * 120}ms`,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="w-full lg:w-[60%] flex flex-col slide-in-right">
              <h3 className="text-3xl md:text-[2.6rem] font-light text-slate-900 leading-[1.25] tracking-[-0.025em]">
                {t("landing.techBody").split("SolarScan AI")[0]}<span className="text-[#FF6600] font-semibold transition-all duration-300 hover:text-[#EA580C]">SolarScan AI</span>{t("landing.techBody").split("SolarScan AI")[1]}</h3>
            </div>
          </div>
        </section>

        {/* ── AI Feature Grid ──────────────────────────────── */}
        <section className="py-24 md:py-32 bg-[#FAF9F6] border-b border-slate-200/70 reveal-on-scroll" id="about">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="mb-20 text-center">
              {/* Plain text label */}
              <p className="text-[#FFAA00] font-mono text-[11px] uppercase tracking-[0.2em] mb-4">{t("landing.aboutLabel")}</p>
              <h2 className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.1] max-w-2xl mx-auto">
                {t("landing.aboutHeading").replace("for Indian rooftops.", "")}<span className="text-[#FF6600]">for Indian rooftops.</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-0 max-w-4xl mx-auto">
              {[
                { Icon: AIIcon,          text: t("landing.feature1") },
                { Icon: SunPulseIcon,    text: t("landing.feature2") },
                { Icon: ChartIcon,       text: t("landing.feature3") },
                { Icon: LocationPinIcon, text: t("landing.feature4") },
                { Icon: ZapIcon,         text: t("landing.feature5") },
                { Icon: FileIcon,        text: t("landing.feature6") },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex gap-5 items-start py-6 border-b border-slate-200/70 reveal-on-scroll"
                  style={{ transitionDelay: `${idx * 60}ms` }}
                >
                  <div className="w-10 h-10 flex items-center justify-center text-[#FF6600] shrink-0 mt-0.5">
                    <item.Icon size={20} color="#FF6600" />
                  </div>
                  <p className="text-[15px] text-slate-500 font-light leading-relaxed pt-1.5">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Stats ────────────────────────────────────────── */}
        <section className="py-24 md:py-32 bg-[#FAF9F6] border-b border-slate-200/70 text-center reveal-on-scroll">
          <div className="max-w-[1200px] mx-auto px-6">
            <p className="text-sm text-slate-500 mb-2">{t("landing.statsHeadingLabel")}</p>
            <p className="text-[11px] font-mono text-neutral-700 uppercase tracking-[0.2em] mb-16">{t("landing.statsHeadingCaption")}</p>
            <div className="flex flex-col md:flex-row justify-center items-center gap-16 md:gap-0">
              <div className="flex-1 reveal-on-scroll">
                <p className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-br from-[#FF6600] to-[#FFAA00] tracking-[-3px] leading-none">₹84K</p>
                <p className="text-sm text-slate-500 mt-3">{t("landing.statsSavingsLabel")}</p>
                <p className="text-[11px] text-neutral-700 mt-1">{t("landing.statsSavingsCaption")}</p>
              </div>
              <div className="hidden md:block w-px h-24 bg-slate-100/80 mx-8" />
              <div className="flex-1 reveal-on-scroll" style={{ transitionDelay: "80ms" }}>
                <p className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-br from-[#FFAA00] to-[#FFD600] tracking-[-3px] leading-none">{t("landing.statsCo2Value")}</p>
                <p className="text-[11px] text-neutral-600 font-mono uppercase tracking-[0.16em] mt-5">CO₂ tons avoided annually</p>
              </div>
              <div className="hidden md:block w-px h-24 bg-slate-100/80 mx-8" />
              <div className="flex-1 reveal-on-scroll" style={{ transitionDelay: "160ms" }}>
                <p className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-br from-[#FF6600] to-amber-300 tracking-[-3px] leading-none">{t("landing.statsTimeValue")}</p>
                <p className="text-sm text-slate-500 mt-3">{t("landing.statsTimeLabel")}</p>
                <p className="text-[11px] text-neutral-700 mt-1">{t("landing.statsTimeCaption")}</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── How It Works ─────────────────────────────────── */}
        <section className="py-24 md:py-32 bg-[#FAF9F6] border-b border-slate-200/70 reveal-on-scroll" id="workflow">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="mb-20 text-center">
              {/* Plain text label */}
              <p className="text-slate-500 font-mono text-[11px] uppercase tracking-[0.2em] mb-4">{t("landing.howLabel")}</p>
              <h2 className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.1] max-w-lg mx-auto">
                {t("landing.howHeading")}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
              {[
                { step: "01", title: t("landing.step1Title"), desc: t("landing.step1Desc"), Icon: LocationPinIcon },
                { step: "02", title: t("landing.step2Title"), desc: t("landing.step2Desc"), Icon: AIIcon },
                { step: "03", title: t("landing.step3Title"), desc: t("landing.step3Desc"), Icon: FileIcon },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="reveal-on-scroll bg-white shadow-sm border border-slate-200/70 rounded-2xl p-8 group hover:border-[#FF6600]/25 transition-all duration-500 cursor-pointer"
                  style={{ transitionDelay: `${idx * 100}ms` }}
                  onClick={() => navigate("/map")}
                >
                  <div className="flex items-start justify-between mb-8">
                    <span className="text-6xl font-mono font-black text-slate-200 group-hover:text-[#FF6600]/10 transition-colors leading-none">{item.step}</span>
                    <div className="text-[#FF6600] flex items-center justify-center transition-colors duration-300">
                      <item.Icon size={28} color="currentColor" />
                    </div>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3 tracking-tight">{item.title}</h3>
                  <p className="text-sm text-neutral-600 leading-relaxed font-light">{item.desc}</p>
                  <div className="mt-6 flex items-center gap-2 text-xs text-[#FF6600]/0 group-hover:text-[#FF6600] transition-all duration-300 font-mono uppercase tracking-widest">
                    <span>{t("landing.stepStartHere")}</span>
                    <ArrowRight className="w-3.5 h-3.5 -translate-x-1 group-hover:translate-x-0 transition-transform" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── City Navigator ────────────────────────────────── */}
        <section className="py-24 bg-[#FAF9F6] border-b border-slate-200/70 reveal-on-scroll">
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 md:grid-cols-12 gap-12">
            <div className="md:col-span-4 flex flex-col gap-3 slide-in-left">
              {/* Plain text label */}
              <p className="text-[#FF6600] font-mono text-[11px] uppercase tracking-[0.2em]">{t("landing.citiesLabel")}</p>
              <h3 className="text-2xl md:text-3xl font-bold text-slate-900 mt-2 leading-tight max-w-xs">
                {t("landing.citiesHeading")}
              </h3>
              <p className="text-sm text-neutral-600 font-light leading-relaxed mt-3 max-w-xs">
                City-specific irradiance data, utility tariffs, and state incentive schemes — pre-loaded for accurate local analysis.
              </p>
            </div>
            <div className="md:col-span-8 flex flex-col gap-0 slide-in-right">
              {["Pune, Maharashtra", "Bangalore, Karnataka", "Delhi National Capital Region", "Hyderabad, Telangana", "Mumbai Municipal Region"].map((city, idx) => (
                <div
                  key={idx}
                  onClick={() => navigate("/map")}
                  className="group flex items-baseline justify-between border-b border-slate-200/70 py-5 hover:border-[#FF6600]/25 transition-all cursor-pointer"
                >
                  <span className="text-xl sm:text-2xl font-light text-neutral-600 group-hover:text-slate-900 transition-colors duration-300">{city}</span>
                  <ArrowRight className="w-5 h-5 text-neutral-800 group-hover:text-[#FF6600] transition-all transform group-hover:translate-x-1 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </section>

      </main>

      {/* ── FAQ & Footer ─────────────────────────────────────── */}
      <footer className="bg-[#FAF9F6] pt-24 relative overflow-hidden border-t border-slate-200/70 reveal-on-scroll" id="faq">
        <div className="max-w-[1200px] mx-auto px-6 relative z-10">

          <div className="mb-24">
            <div className="mb-12">
              {/* Plain text label */}
              <p className="text-[#FFAA00] font-mono text-[11px] uppercase tracking-[0.2em] mb-5">{t("landing.faqLabel")}</p>
              <h2 className="text-3xl md:text-5xl font-extrabold text-slate-900 leading-[1.1] tracking-tight">
                {t("landing.faqHeading")}
              </h2>
            </div>
            <div className="border-t border-slate-200/70">
              {[
                { q: t("landing.faq1Q"), a: t("landing.faq1A") },
                { q: t("landing.faq2Q"), a: t("landing.faq2A") },
                { q: t("landing.faq3Q"), a: t("landing.faq3A") },
                { q: t("landing.faq4Q"), a: t("landing.faq4A") },
              ].map((faq, index) => (
                <div className="border-b border-slate-200/70" key={index}>
                  <button
                    onClick={() => setOpenFaq(openFaq === index ? null : index)}
                    className="w-full py-7 flex justify-between items-center text-left px-2 cursor-pointer border-none bg-transparent"
                  >
                    <span className={`text-lg md:text-xl font-light transition-colors ${openFaq === index ? "text-[#FF6600]" : "text-slate-700 hover:text-slate-900"}`}>{faq.q}</span>
                    <span className={`w-8 h-8 flex items-center justify-center rounded-lg border transition-all shrink-0 ml-4 ${openFaq === index ? "bg-[#FF6600] text-white border-[#FF6600]" : "border-slate-200 text-neutral-600"}`}>
                      <Plus className={`w-4 h-4 transition-transform duration-300 ${openFaq === index ? "rotate-45" : ""}`} />
                    </span>
                  </button>
                  <div className={`transition-all duration-300 overflow-hidden ${openFaq === index ? "max-h-48 opacity-100 pb-7" : "max-h-0 opacity-0"}`}>
                    <div className="px-2 text-slate-500 max-w-2xl text-sm leading-relaxed font-light">{faq.a}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── CTA Section with Ambient Glow ─────────────────── */}
        <CTASection
          title={t("landing.ctaHeroTitle")}
          action={{
            text: t("landing.cta") + " \u2192",
            href: "/map",
            variant: "glow"
          }}
          className="border-t border-b border-slate-200/70 bg-[#FAF9F6] py-20 sm:py-24"
        />

        <div className="max-w-[1200px] mx-auto px-6 relative z-10 pt-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 pb-20 border-b border-slate-200/70">
            <div className="lg:col-span-4 space-y-6">
              <div className="flex items-center gap-2">
                <img src="/logo.png" alt="SolarScan AI Logo" className="w-12 h-12 object-contain" />
                <span className="text-lg font-bold tracking-tight text-slate-900">SolarScan <span className="font-semibold text-[#FF6600]">AI</span></span>
              </div>
              <p className="text-neutral-600 text-sm leading-relaxed max-w-xs">{t("landing.footerTagline")}</p>
              <div className="flex space-x-4 text-neutral-700">
                <a href="#" className="hover:text-[#FF6600] transition-colors"><Instagram className="w-5 h-5" /></a>
                <a href="#" className="hover:text-[#FF6600] transition-colors"><Linkedin className="w-5 h-5" /></a>
                <a href="#" className="hover:text-[#FF6600] transition-colors"><Twitter className="w-5 h-5" /></a>
              </div>
            </div>
            <div className="lg:col-span-8 grid grid-cols-2 md:grid-cols-5 gap-8">
              {[
                { title: "Product", links: [{ label: "Analyze Rooftop", action: () => navigate("/map") }, { label: "View Sample Map", action: () => navigate("/map") }] },
                { title: "Resources", links: [{ label: "Market Insights", action: () => navigate("/market-insights") }, { label: "Policy Tracker", action: () => navigate("/policy-tracker") }] },
                { title: "Company", links: [{ label: "About Us", action: () => {} }, { label: "Contact", action: () => {} }] },
                { title: "Technology", links: [{ label: "SolarNet AI", action: () => {} }, { label: "NASA Integration", action: () => {} }] },
                { title: "Legal", links: [{ label: "Privacy Policy", action: () => navigate("/privacy") }, { label: "Terms of Service", action: () => {} }] },
              ].map((col) => (
                <div key={col.title}>
                  <h4 className="text-slate-500 font-mono mb-5 text-[11px] uppercase tracking-[0.14em]">{col.title}</h4>
                  <ul className="space-y-3 text-sm text-neutral-700 list-none p-0">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        <button onClick={link.action} className="hover:text-[#FF6600] transition-colors cursor-pointer bg-transparent border-none p-0 text-left">
                          {link.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="py-8 flex flex-col md:flex-row justify-between items-center gap-6 text-xs text-neutral-700 font-mono">
            <span>© {new Date().getFullYear()} SolarScan AI. Rooftop solar analysis for India. All Rights Reserved.</span>
            <div className="flex space-x-6">
              <button onClick={() => navigate("/privacy")} className="hover:text-[#FF6600] transition-colors bg-transparent border-none cursor-pointer p-0">{t("landing.footerPrivacy")}</button>
              <button className="hover:text-[#FF6600] transition-colors bg-transparent border-none cursor-pointer p-0">{t("landing.footerSitemap")}</button>
            </div>
          </div>

        </div>

        <div className="absolute bottom-0 left-0 right-0 overflow-hidden pointer-events-none select-none flex justify-center opacity-[0.018]">
          <span className="block text-[16vw] font-black leading-[0.75] tracking-tighter text-slate-900">SOLARSCAN</span>
        </div>
      </footer>

      {/* Mobile Sticky CTA */}
      {showMobileCta && (
        <div className="fixed bottom-0 left-0 right-0 z-40 p-4 bg-[#FAF9F6]/95 backdrop-blur-md border-t border-white/8 md:hidden animate-in slide-in-from-bottom duration-300">
          <button
            onClick={() => navigate("/map")}
            className="btn-primary w-full py-3.5 bg-[#FF6600] text-white font-bold text-sm rounded-xl hover:bg-orange-500 transition-all active:scale-[0.98] border-none cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span>{t("landing.mobileCta")}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}


    </div>
  );
};

export default LandingPage;

