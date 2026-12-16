import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Header } from "@/components/ui/header-3";
import { CheckCircle2, Loader2, Lock, ShieldAlert } from "lucide-react";

export default function ContactPage() {
  const [searchParams] = useSearchParams();
  const defaultTopic = searchParams.get("topic") === "care-plus" ? "care_plus" : "homeowner_quote";

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [topic, setTopic] = useState(defaultTopic);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    document.title = "Contact Solar Experts | SolarScan AI";
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!name.trim()) {
      setErrorMsg("Please enter your full name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      setErrorMsg("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          city: city.trim() || "India",
          scanId: `contact-${topic}-${Date.now()}`,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not submit your request. Please try again.");
      }
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit form.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#FF6600] focus:outline-none";

  return (
    <div className="min-h-[100dvh] bg-[#FAF9F6] text-slate-900 antialiased overflow-x-clip">
      <Header />

      <main className="mx-auto max-w-2xl px-6 pt-28 pb-20">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6600]/35 bg-[#FF6600]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EA580C] mb-4">
            24-Hour Expert Response
          </span>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
            Start Your Solar Journey
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600">
            Questions before you order, Care+ diagnostics, or installer partnership inquiries — our engineering team responds within 24 hours.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white shadow-sm p-6 sm:p-8 shadow-2xl">
          {submitted ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
              <h2 className="text-2xl font-bold text-slate-900">Request received</h2>
              <p className="text-sm text-slate-700 max-w-md mx-auto">
                Thank you, {name}. A SolarScan AI specialist will reach out on <span className="font-mono text-slate-900">{phone}</span> within 24 hours.
              </p>
              <Link
                to="/map"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF6600] px-6 py-3 text-xs font-bold text-white hover:bg-[#ff7a1a] transition-colors"
              >
                Launch Satellite Roof Designer
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/10 p-3.5 text-xs text-red-600"
                >
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-800">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    placeholder="e.g. Ananya Deshmukh"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-phone" className="block text-xs font-semibold text-slate-800">
                    10-Digit Mobile Number
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    maxLength={10}
                    required
                    placeholder="e.g. 9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-city" className="block text-xs font-semibold text-slate-800">
                    City &amp; State
                  </label>
                  <input
                    id="contact-city"
                    type="text"
                    placeholder="e.g. Pune, Maharashtra"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-topic" className="block text-xs font-semibold text-slate-800">
                    How can we help?
                  </label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className={`${inputCls} bg-[#111218]`}
                  >
                    <option value="homeowner_quote">Homeowner Solar Quote</option>
                    <option value="care_plus">Care+ Maintenance / Orphaned System Rescue</option>
                    <option value="battery_retrofit">Add Battery to Existing Solar</option>
                    <option value="epc_partner">Installer / EPC Partnership</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-msg" className="block text-xs font-semibold text-slate-800">
                  Message (optional)
                </label>
                <textarea
                  id="contact-msg"
                  rows={3}
                  placeholder="Share your average monthly electricity bill or roof details…"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-[#FF6600] text-sm font-bold text-white hover:bg-[#ff7a1a] active:scale-[0.98] disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting…</> : "Submit Request"}
              </button>

              <p className="text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5 pt-2">
                <Lock className="h-3 w-3" />
                256-bit SSL encrypted · Your contact details are never sold ·{" "}
                <Link to="/terms" className="underline hover:text-slate-900">Terms</Link> &amp;{" "}
                <Link to="/privacy" className="underline hover:text-slate-900">Privacy</Link>
              </p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
