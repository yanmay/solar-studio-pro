import { ExternalLink, Star, MapPin, ShieldCheck } from "lucide-react";
import { track } from "@/lib/analytics";

const PARTNERS: {
  name: string;
  tagline: string;
  rating: number;
  reviews: number;
  cities: string[];
  affiliate: (kw: number, city?: string) => string;
  badges?: string[];
}[] = [
  {
    name: "Loom Solar",
    tagline: "AC modules · Lithium batteries · Pan-India installation",
    rating: 4.6,
    reviews: 2840,
    cities: ["All India"],
    affiliate: (kw, city) =>
      `https://www.loomsolar.com/pages/contact-us?utm_source=solarscan&utm_medium=lead&utm_campaign=quote&kw=${kw}${city ? `&city=${encodeURIComponent(city)}` : ""}`,
    badges: ["MNRE Channel Partner", "ALMM Listed"],
  },
  {
    name: "Fenice Energy",
    tagline: "20+ years · 65,000+ rooftops installed in India",
    rating: 4.4,
    reviews: 1230,
    cities: ["Maharashtra", "Karnataka", "Tamil Nadu", "Gujarat", "Delhi NCR"],
    affiliate: (kw, city) =>
      `https://www.feniceenergy.com/get-quote?ref=solarscan&kw=${kw}${city ? `&city=${encodeURIComponent(city)}` : ""}`,
    badges: ["MNRE Empanelled", "ISO 9001"],
  },
  {
    name: "Tata Power Solar",
    tagline: "Tata trust · End-to-end EPC · 25-yr warranty",
    rating: 4.5,
    reviews: 5670,
    cities: ["All India"],
    affiliate: (kw, city) =>
      `https://www.tatapowersolar.com/rooftop-solar-solutions/?source=solarscan&kw=${kw}${city ? `&city=${encodeURIComponent(city)}` : ""}`,
    badges: ["BEE Star", "MNRE Channel Partner"],
  },
];

interface InstallerMarketplaceProps {
  installedKw: number;
  city?: string;
}

const InstallerMarketplace = ({ installedKw, city }: InstallerMarketplaceProps) => {
  return (
    <div
      className="bg-[#fffdf8] border border-[#17140f]/20 rounded-xl p-6 sm:p-8 mt-4 text-[#17140f] relative overflow-hidden"
      role="region"
      aria-label="Solar installer marketplace"
    >
      <div className="flex items-center gap-2.5 mb-1.5">
        <div className="w-9 h-9 rounded-lg bg-[#c4ecd6] text-[#1e5c3e] flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#17140f] tracking-tight">Compare Verified Installers</h2>
          <p className="text-xs text-[#6d665a]">
            MNRE-empanelled partners that handle PM Surya Ghar paperwork & subsidy disbursal end-to-end.
          </p>
        </div>
      </div>

      <div className="space-y-3.5 mt-6">
        {PARTNERS.map((p) => (
          <div
            key={p.name}
            className="border border-[#17140f]/16 bg-[#f5f1e8] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-[#e5452b] transition-all duration-200 group"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[#17140f] text-base group-hover:text-[#e5452b] transition-colors">{p.name}</span>
                <span className="flex items-center gap-1 text-xs text-[#c9341c] font-mono">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span className="font-bold text-[#17140f]">{p.rating}</span>
                  <span className="text-[#6d665a]">({p.reviews.toLocaleString()})</span>
                </span>
              </div>
              <div className="text-xs text-[#4a443b] mt-1">{p.tagline}</div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3">
                <span className="flex items-center gap-1 text-[11px] font-mono text-[#6d665a]">
                  <MapPin className="w-3 h-3 text-[#e5452b]" /> {p.cities.join(" · ")}
                </span>
                {p.badges?.map((b) => (
                  <span
                    key={b}
                    className="text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 bg-[#c4ecd6] text-[#1e5c3e] rounded"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <a
              href={p.affiliate(installedKw, city)}
              onClick={() => track("Installer Quote Click", { partner: p.name, kw: installedKw })}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="shrink-0 inline-flex items-center justify-center gap-2 bg-[#e5452b] hover:bg-[#c9341c] text-white text-xs font-bold uppercase tracking-wider px-4 py-2.5 rounded-lg active:scale-95 transition-all cursor-pointer font-mono"
            >
              <span>Get Quote</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ))}
      </div>

      <div className="text-[10px] font-mono text-[#6d665a] text-center mt-5">
        Empanelled Partner Network · SolarScan AI direct referral system with zero hidden markups.
      </div>
    </div>
  );
};

export default InstallerMarketplace;
