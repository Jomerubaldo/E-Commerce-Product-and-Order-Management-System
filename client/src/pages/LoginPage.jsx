import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { login, register } from "../services/authService";
import { useAuthStore } from "../store/authStore";
import { getErrorMessage } from "../utils/format";

const emptyForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
};

const LoginPage = () => {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((state) => state.setAuth);

  const isRegister = mode === "register";

  const handleChange = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      if (isRegister) {
        if (!form.name.trim() || !form.phone.trim()) {
          setError("Name and phone are required.");
          return;
        }

        const response = await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim(),
        });

        const { token, user } = response.data.data;
        setAuth({ token, user });
        navigate("/", { replace: true });
        return;
      }

      const response = await login(form.email.trim(), form.password);
      const { token, user } = response.data.data;
      setAuth({ token, user });

      const from = location.state?.from?.pathname;

      if (user.role === "ADMIN") {
        navigate(from?.startsWith("/admin") ? from : "/admin", {
          replace: true,
        });
      } else {
        navigate(from && !from.startsWith("/admin") ? from : "/shop", {
          replace: true,
        });
      }
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          isRegister ? "Failed to create account." : "Invalid email or password.",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    "w-full rounded-md border border-stone-300 px-3 py-2 text-sm focus:border-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-800/20";

  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-stone-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold tracking-wide">
        {isRegister ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-sm text-stone-500">
        {isRegister
          ? "Register to shop, save addresses, and track your orders."
          : "Login to continue shopping or manage your store."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {isRegister && (
          <>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="name">
                Full name
              </label>
              <input
                id="name"
                value={form.name}
                onChange={handleChange("name")}
                className={inputClass}
                placeholder="Juan Dela Cruz"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="phone">
                Phone number
              </label>
              <input
                id="phone"
                value={form.phone}
                onChange={handleChange("phone")}
                className={inputClass}
                placeholder="09171234567"
              />
            </div>
          </>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="email">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            value={form.email}
            onChange={handleChange("email")}
            className={inputClass}
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={isRegister ? 8 : undefined}
            value={form.password}
            onChange={handleChange("password")}
            className={inputClass}
            placeholder={isRegister ? "At least 8 characters" : "••••••••"}
          />
        </div>

        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-md bg-neutral-950 px-4 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy
            ? "Please wait..."
            : isRegister
              ? "Create account"
              : "Login"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        {isRegister ? "Already have an account?" : "New to Clothique?"}{" "}
        <button
          type="button"
          onClick={() => {
            setMode(isRegister ? "login" : "register");
            setForm(emptyForm);
            setError("");
          }}
          className="font-medium text-stone-900 underline"
        >
          {isRegister ? "Login here" : "Register here"}
        </button>
      </p>

      <p className="mt-4 text-center text-xs text-stone-400">
        <Link to="/" className="hover:text-stone-700">
          ← Back to home
        </Link>
      </p>
    </div>
  );
};

export default LoginPage;
