import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Unable to sign in. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto h-11 w-11 rounded-xl bg-indigo-500 flex items-center justify-center font-bold text-white text-lg">
            FF
          </div>
          <h1 className="mt-4 text-2xl font-bold text-white">Sign in to FlowForge</h1>
          <p className="mt-1 text-sm text-slate-400">
            Multi-tenant workflow management & operational tracking
          </p>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl bg-white p-6 shadow-xl space-y-4"
        >
          {error && <Alert variant="error" message={error} />}

          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              placeholder="owner@acme.dev"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Signing in..." : "Sign in"}
          </Button>

          <p className="text-center text-sm text-slate-600">
            Need an account?{" "}
            <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-500">
              Create one
            </Link>
          </p>
        </form>

        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 text-xs text-slate-300 space-y-2">
          <p className="font-semibold text-slate-100">Seeded Local Demo Accounts</p>
          <p>
            Org 1 (Acme Operations): <code className="text-indigo-300">owner@acme.dev</code>,{" "}
            <code className="text-indigo-300">admin@acme.dev</code>,{" "}
            <code className="text-indigo-300">member@acme.dev</code>
          </p>
          <p>
            Org 2 (Northstar University):{" "}
            <code className="text-indigo-300">dean@northstar.edu</code>
          </p>
          <p>
            Password: <code className="text-emerald-300">ChangeMe-123!</code>
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setEmail("owner@acme.dev");
              setPassword("ChangeMe-123!");
            }}
          >
            Fill Demo Owner
          </Button>
        </div>
      </div>
    </main>
  );
}
