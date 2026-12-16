import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Mail, Lock, ShieldAlert, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { signIn, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || "/";

  useEffect(() => { if (user) navigate(from, { replace: true }); }, [user, navigate, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { setErrorMsg("Please fill in all fields."); return; }
    setSubmitting(true); setErrorMsg("");
    try {
      await signIn(email, password);
      toast({ title: "Welcome back", description: "Signed in to your SolarScan AI account." });
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="professional-product-ui min-h-[100dvh] flex flex-col items-center justify-center px-4 py-16 antialiased text-slate-900 selection:bg-[#FF6600]/30"
      style={{ background: "#FAF9F6" }}
    >
      <div className="w-full max-w-sm relative z-10 space-y-6">
        {/* Back link */}
        <Link to="/" className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors duration-150 text-[12px] font-medium w-fit">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>

        {/* Logo & Heading */}
        <div className="text-center space-y-2 pb-2">
          <div className="flex items-center justify-center gap-2.5 mb-3">
            <svg width="42" height="33" viewBox="18 26 64 45" fill="none" role="img" aria-label="SunPowerLink logo" className="shrink-0"><path d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z" fill="#17140f" /><polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" /><polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" /><polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" /></svg>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            SolarScan <span className="text-[#FF6600]">AI</span>
          </h1>
          <p className="text-[13px] text-slate-600">Sign in to your rooftop solar account</p>
        </div>

        {/* Card */}
        <div
          className="rounded-3xl border border-slate-200 p-7 space-y-5 bg-slate-50 shadow-[0_20px_50px_rgba(15,23,42,0.08)] bg-white"
        >
          {errorMsg && (
            <div role="alert" className="flex items-start gap-3 p-3.5 rounded-xl bg-red-500/[0.08] border border-red-500/20 text-red-600 text-[12px] leading-snug animate-in fade-in duration-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <fieldset className="space-y-1.5">
              <label htmlFor="email" className="text-[11px] font-semibold text-slate-700 uppercase tracking-widest flex items-center gap-1">
                <Mail className="w-3 h-3" /> Email
              </label>
              <input
                id="email" type="email" required autoComplete="email"
                value={email} onChange={e => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-4 py-3 rounded-xl text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#FF6600]/60 focus:ring-2 focus:ring-[#FF6600]/25 transition-all duration-150"
              />
            </fieldset>

            <fieldset className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-[11px] font-semibold text-slate-700 uppercase tracking-widest flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Password
                </label>
                <Link to="/auth/forgot-password" className="text-[11px] text-[#FF6600] hover:text-[#EA580C] transition-colors duration-150">
                  Forgot?
                </Link>
              </div>
              <input
                id="password" type="password" required autoComplete="current-password"
                value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#FF6600]/60 focus:ring-2 focus:ring-[#FF6600]/25 transition-all duration-150"
              />
            </fieldset>

            <button
              type="submit" disabled={submitting}
              className="w-full h-12 rounded-xl font-bold text-[13px] text-black flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer border-none mt-2"
              style={{
                background: "linear-gradient(135deg, #FF6600 0%, #FF8C38 100%)",
                boxShadow: "0 0 32px rgba(255,102,0,0.25), inset 0 1px 0 rgba(255,255,255,0.15)",
              }}
            >
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</> : "Sign In"}
            </button>
          </form>

          <p className="text-center text-[12px] text-slate-600 pt-2 border-t border-slate-200">
            Don't have an account?{" "}
            <Link to="/auth/signup" className="text-[#FF6600] hover:text-[#EA580C] font-semibold transition-colors duration-150">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
