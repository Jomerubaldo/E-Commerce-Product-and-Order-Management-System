import { useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { login, register } from "../services/authService";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import { getErrorMessage } from "../utils/format";
import {
  getPasswordValidationError,
  isStrongPassword,
} from "../utils/passwordPolicy";
import PasswordStrength from "../components/PasswordStrength";
import loginBgPicture from "../assets/Daily Wear T-Shirt by Peshkas.jpeg";

const emptyForm = { name: "", email: "", password: "", phone: "" };
const CURRENT_YEAR = new Date().getFullYear();

export default function LoginPage() {
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const defaultTab =
    searchParams.get("tab") === "register" ? "register" : "login";
  const setAuth = useAuthStore((state) => state.setAuth);
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const refreshCart = useCartStore((state) => state.refresh);
  const justAuthenticated = useRef(false);

  useEffect(() => {
    if (!token || !user || busy || justAuthenticated.current) return;

    navigate(user.role === "ADMIN" ? "/admin" : "/account", {
      replace: true,
    });
  }, [token, user, busy, navigate]);

  const handleChange = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const notice = location.state?.notice;

  const finish = async (token, user) => {
    justAuthenticated.current = true;
    setAuth({ token, user });
    await refreshCart();

    const fromLocation = location.state?.from;
    const from = fromLocation
      ? `${fromLocation.pathname ?? ""}${fromLocation.search ?? ""}${fromLocation.hash ?? ""}`
      : "";

    if (user.role === "ADMIN") {
      navigate(from?.startsWith("/admin") ? from : "/admin", { replace: true });
    } else {
      navigate(from && !from.startsWith("/admin") ? from : "/shop", {
        replace: true,
      });
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const response = await login(form.email.trim(), form.password);
      const { token, user } = response.data.data;
      await finish(token, user);
    } catch (err) {
      setError(getErrorMessage(err, "Invalid email or password."));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.name.trim() || !form.phone.trim()) {
      setError("Name and phone are required.");
      return;
    }

    if (!isStrongPassword(form.password)) {
      setError(getPasswordValidationError(form.password));
      return;
    }

    setBusy(true);

    try {
      const response = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
      });
      const { token, user } = response.data.data;
      await finish(token, user);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to create account."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div
        style={{ backgroundImage: `url(${loginBgPicture})` }}
        className="relative hidden flex-col justify-between overflow-hidden bg-neutral-950 bg-cover bg-center bg-no-repeat p-10 text-white lg:flex"
      >
        {/* Dark overlay so the text stays readable on any image */}
        <div className="absolute inset-0 bg-black/50" />

        <Link
          to="/"
          className="relative z-10 text-2xl font-bold tracking-[0.2em]"
        >
          JCM STORE
        </Link>

        <div className="relative z-10">
          <ShoppingBag className="size-10" />
          <h1 className="mt-6 text-4xl font-bold leading-tight">
            Your style, saved and ready.
          </h1>
          <p className="mt-4 max-w-md text-neutral-300">
            Sign in to track your orders, manage saved addresses, and check out
            faster. New to JCM Store? Create an account and start shopping.
          </p>
        </div>

        <p className="relative z-10 text-sm text-neutral-400">
          © {CURRENT_YEAR} JCM Store
        </p>
      </div>

      <div className="flex items-center justify-center bg-muted/30 p-6">
        <div className="w-full max-w-md">
          <Button asChild variant="ghost" className="mb-4 -ml-2">
            <Link to="/">
              <ArrowLeft /> Back to store
            </Link>
          </Button>

          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">
                <span className="lg:hidden">JCM STORE</span>
                <span className="hidden lg:inline">Welcome</span>
              </CardTitle>
              <CardDescription>
                Login or create an account to continue.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {notice && (
                <p
                  className="mb-4 rounded-md border bg-muted px-3 py-2 text-sm text-muted-foreground"
                  role="status"
                >
                  {notice}
                </p>
              )}
              <Tabs key={defaultTab} defaultValue={defaultTab}>
                <TabsList className="w-full">
                  <TabsTrigger value="login" className="flex-1">
                    Login
                  </TabsTrigger>
                  <TabsTrigger value="register" className="flex-1">
                    Register
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="login">
                  <form onSubmit={handleLogin} className="space-y-4 pt-4">
                    <div>
                      <Label htmlFor="login-email">Email</Label>
                      <Input
                        id="login-email"
                        type="email"
                        required
                        className="mt-1"
                        value={form.email}
                        onChange={handleChange("email")}
                        placeholder="you@example.com"
                      />
                    </div>
                    <div>
                      <Label htmlFor="login-password">Password</Label>
                      <Input
                        id="login-password"
                        type="password"
                        required
                        className="mt-1"
                        value={form.password}
                        onChange={handleChange("password")}
                        placeholder="••••••••"
                      />
                    </div>

                    {error && (
                      <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                        {error}
                      </p>
                    )}

                    <Button type="submit" className="w-full" disabled={busy}>
                      {busy ? "Logging in..." : "Login"}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="register">
                  <form onSubmit={handleRegister} className="space-y-4 pt-4">
                    <div>
                      <Label htmlFor="register-name">Full name</Label>
                      <Input
                        id="register-name"
                        required
                        className="mt-1"
                        value={form.name}
                        onChange={handleChange("name")}
                        placeholder="Juan Dela Cruz"
                      />
                    </div>
                    <div>
                      <Label htmlFor="register-phone">Phone number</Label>
                      <Input
                        id="register-phone"
                        required
                        className="mt-1"
                        value={form.phone}
                        onChange={handleChange("phone")}
                        placeholder="09171234567"
                      />
                    </div>
                    <div>
                      <Label htmlFor="register-email">Email</Label>
                      <Input
                        id="register-email"
                        type="email"
                        required
                        className="mt-1"
                        value={form.email}
                        onChange={handleChange("email")}
                        placeholder="you@example.com"
                      />
                    </div>
                    <div>
                      <Label htmlFor="register-password">Password</Label>
                      <div className="relative mt-1">
                        <Input
                          id="register-password"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="new-password"
                          className="pr-10"
                          value={form.password}
                          onChange={handleChange("password")}
                          placeholder="Create a strong password"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowPassword((current) => !current)
                          }
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          aria-pressed={showPassword}
                          className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {showPassword ? (
                            <EyeOff className="size-4" aria-hidden="true" />
                          ) : (
                            <Eye className="size-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <PasswordStrength password={form.password} />
                    </div>

                    {error && (
                      <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                        {error}
                      </p>
                    )}

                    <Button type="submit" className="w-full" disabled={busy}>
                      {busy ? "Creating account..." : "Create account"}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
