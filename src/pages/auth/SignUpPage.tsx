import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Mail, Lock, User, Phone, ShieldAlert, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SignUpPage() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"homeowner" | "installer">("homeowner");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { signUp, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => { if (user) navigate("/", { replace: true }); }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !fullName || !phone) { setErrorMsg("Please fill in all fields."); return; }
    if (!/^[6-9]\d{9}$/.test(phone)) { setErrorMsg("Enter a valid 10-digit Indian mobile number."); return; }
    setSubmitting(true); setErrorMsg("");
    try {
      await signUp(email, password, fullName, phone, role);
      toast({ title: "Registration successful", description: "Check your email to verify your account." });
      navigate("/auth/signin");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = "w-full px-4 py-3 rounded-xl text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-200 bg-slate-50 focus:outline-none focus:border-[#FF6600]/60 focus:ring-2 focus:ring-[#FF6600]/25 transition-all duration-150";

  return (
    <div
      className="professional-product-ui min-h-[100dvh] flex flex-col items-center justify-center px-4 py-16 antialiased text-slate-900 selection:bg-[#FF6600]/30"
      style={{ background: "#FAF9F6" }}
    >
      <div className="w-full max-w-md relative z-10 space-y-6">
        <Link to="/" className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors duration-150 text-[12px] font-medium w-fit">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>

        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2.5 mb-3">
            <svg width="42" height="33" viewBox="18 26 64 45" fill="none" role="img" aria-label="SunPowerLink logo" className="shrink-0"><path d="M 21.5 67 L 58.5 30 L 76.5 48 L 67.1 48 L 58.5 39.4 L 30.9 67 Z" fill="#17140f" /><polygon points="55,49 65.5,49 57.5,57 47,57" fill="#FF6600" /><polygon points="67.5,49 78,49 70,57 59.5,57" fill="#FF6600" /><polygon points="47,59 57.5,59 49.5,67 39,67" fill="#FF6600" /></svg>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Create Account
          </h1>
          <p className="text-[13px] text-slate-600">Join SolarScan <span className="text-[#FF6600]">AI</span> to track scans and solar potential</p>
        </div>

        <div className="rounded-3xl border border-slate-200 p-7 space-y-5 bg-slate-50 shadow-[0_20px_50px_rgba(15,23,42,0.08)] bg-white">
          {errorMsg && (
            <div role="alert" className="flex items-start gap-3 p-3.5 rounded-xl bg-red-500/[0.08] border border-red-500/20 text-red-600 text-[12px] leading-snug animate-in fade-in duration-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <fieldset className="space-y-1.5">
                <label htmlFor="signup-name" className="text-[11px] font-semibold text-slate-700 uppercase tracking-widest flex items-center gap-1">
                  <User className="w-3 h-3" /> Full Name
                </label>
                <input id="signup-name" type="text" required placeholder="Rahul Sharma" value={fullName} onChange={e => setFullName(e.target.value)} className={inputClass} />
              </fieldset>
              <fieldset className="space-y-1.5">
                <label htmlFor="signup-phone" className="text-[11px] font-semibold text-slate-700 uppercase tracking-widest flex items-center gap-1">
                  <Phone className="w-3 h-3" /> Mobile
                </label>
                <input id="signup-phone" type="tel" required maxLength={10} placeholder="9876543210" value={phone} onChange={e => setPhone(e.target.value)} className={inputClass} />
              </fieldset>
            </div>

            <fieldset className="space-y-1.5">
              <label htmlFor="signup-email" className="text-[11px] font-semibold text-slate-700 uppercase tracking-widest flex items-center gap-1">
                <Mail className="w-3 h-3" /> Email
              </label>
              <input id="signup-email" type="email" required placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
            </fieldset>

            <fieldset className="space-y-1.5">
              <label htmlFor="signup-password" className="text-[11px] font-semibold text-slate-700 uppercase tracking-widest flex items-center gap-1">
                <Lock className="w-3 h-3" /> Password
              </label>
              <input id="signup-password" type="password" required placeholder="Min. 6 characters" value={password} onChange={e => setPassword(e.target.value)} className={inputClass} />
            </fieldset>

            {/* Role Toggle */}
            <fieldset className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-700 uppercase tracking-widest">I am a</label>
              <div className="grid grid-cols-2 gap-3">
                {(["homeowner", "installer"] as const).map(r => (
                  <button
                    key={r} type="button" onClick={() => setRole(r)}
                    className={`py-2.5 px-4 rounded-xl border text-[12px] font-semibold transition-all duration-150 cursor-pointer capitalize ${
                      role === r
                        ? "bg-[#FF6600]/15 border-[#FF6600]/60 text-[#EA580C]"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                  >
                    {r === "homeowner" ? "Homeowner" : "Solar Installer"}
                  </button>
                ))}
              </div>
            </fieldset>

            <button
              type="submit" disabled={submitting}
              className="w-full h-12 rounded-xl font-bold text-[13px] text-black flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer border-none mt-2"
              style={{
                background: "linear-gradient(135deg, #FF6600 0%, #FF8C38 100%)",
                boxShadow: "0 0 32px rgba(255,102,0,0.25), inset 0 1px 0 rgba(255,255,255,0.15)",
              }}
            >
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account…</> : "Create Account"}
            </button>
          </form>

          <p className="text-center text-[12px] text-slate-600 pt-2 border-t border-slate-200">
            Already have an account?{" "}
            <Link to="/auth/signin" className="text-[#FF6600] hover:text-[#EA580C] font-semibold transition-colors duration-150">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
