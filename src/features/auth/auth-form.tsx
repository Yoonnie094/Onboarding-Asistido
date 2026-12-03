"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthPanel } from "@/components/auth-panel";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "login" | "register";

export function AuthForm({
  mode,
  supabaseConfigured,
  initialError = null,
}: {
  mode: AuthMode;
  supabaseConfigured: boolean;
  /** Aviso a mostrar al cargar (p. ej. desde /login?error=auth_callback). */
  initialError?: string | null;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [passwordValue, setPasswordValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const router = useRouter();
  const isRegistering = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setNoticeDismissed(true);
    setSuccessMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const username = String(formData.get("username") ?? "").trim().toLowerCase();
    const passwordConfirmation = String(formData.get("password-confirmation") ?? "");

    if (!email || !password) {
      setErrorMessage("Completa el correo y la contraseña.");
      return;
    }

    if (isRegistering && !/^[a-z0-9_]{3,24}$/.test(username)) {
      setErrorMessage("El nombre de usuario debe tener entre 3 y 24 letras, números o guiones bajos.");
      return;
    }

    if (isRegistering && !isStrongPassword(password)) {
      setErrorMessage("La contraseña debe tener al menos 8 caracteres e incluir mayúscula, minúscula, número y símbolo.");
      return;
    }

    if (isRegistering && password !== passwordConfirmation) {
      setErrorMessage("Las contraseñas no coinciden.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();

      if (isRegistering) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username },
          },
        });

        if (error) {
          setErrorMessage(getAuthErrorMessage(error.message, mode));
          return;
        }

        if (!data.session) {
          setPendingEmail(email);
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });

        if (error) {
          setErrorMessage(getAuthErrorMessage(error.message, mode));
          return;
        }
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage(
        "No fue posible conectar con Supabase. Revisa la configuración e inténtalo nuevamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingEmail) return;
    setErrorMessage(null);
    setIsVerifying(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token: verificationCode.trim(),
        type: "email",
      });

      if (error) {
        setErrorMessage("El código no es válido o ya venció. Revisa el correo e inténtalo otra vez.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("No fue posible verificar el correo. Revisa tu conexión e inténtalo nuevamente.");
    } finally {
      setIsVerifying(false);
    }
  }

  async function resendVerificationCode() {
    if (!pendingEmail) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resend({ type: "signup", email: pendingEmail });
      if (error) {
        setErrorMessage("No pudimos reenviar el código todavía. Espera un momento e inténtalo de nuevo.");
      } else {
        setSuccessMessage("Te enviamos un nuevo código. Revisa tu correo.");
      }
    } catch {
      setErrorMessage("No fue posible reenviar el código. Revisa tu conexión.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthPanel
      description={
        isRegistering
          ? "Crea tu cuenta para guardar las labores y observaciones de tu campo."
          : "Ingresa con el correo asociado a tu cuenta de GAMAC."
      }
      eyebrow={isRegistering ? "Nuevo acceso" : "Acceso seguro"}
      footer={
        isRegistering ? (
          <p>
            ¿Ya tienes una cuenta?{" "}
            <Link className="font-semibold text-forest underline-offset-4 hover:underline" href="/login">
              Inicia sesión
            </Link>
          </p>
        ) : (
          <p>
            ¿Aún no tienes una cuenta?{" "}
            <Link className="font-semibold text-forest underline-offset-4 hover:underline" href="/register">
              Regístrate
            </Link>
          </p>
        )
      }
      title={isRegistering ? "Crea tu cuenta" : "Bienvenido de vuelta"}
    >
      {pendingEmail ? (
        <div className="space-y-5">
          <p className="rounded-xl border border-forest/20 bg-forest/5 px-4 py-3 text-sm leading-6 text-forest-dark" role="status">
            Enviamos un código de 6 dígitos a <strong>{pendingEmail}</strong>. Ingrésalo para confirmar tu cuenta.
          </p>
          <form className="space-y-4" onSubmit={handleVerifyEmail}>
            <div>
              <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="signup-verification-code">
                Código de verificación
              </label>
              <input
                autoComplete="one-time-code"
                className="form-input text-center text-xl font-bold tracking-[0.35em]"
                id="signup-verification-code"
                inputMode="numeric"
                maxLength={6}
                onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                pattern="[0-9]{6}"
                placeholder="123456"
                required
                value={verificationCode}
              />
            </div>
            {errorMessage ? <p className="text-sm text-red-700" role="alert">{errorMessage}</p> : null}
            {successMessage ? <p className="text-sm text-forest" role="status">{successMessage}</p> : null}
            <Button className="w-full" disabled={isVerifying || verificationCode.length !== 6} type="submit">
              {isVerifying ? "Verificando…" : "Confirmar correo"}
            </Button>
          </form>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <button className="font-semibold text-forest underline-offset-4 hover:underline" disabled={isSubmitting} onClick={resendVerificationCode} type="button">
              {isSubmitting ? "Reenviando…" : "Reenviar código"}
            </button>
            <button className="text-muted-foreground underline-offset-4 hover:underline" onClick={() => { setPendingEmail(null); setVerificationCode(""); setErrorMessage(null); }} type="button">
              Cambiar correo
            </button>
          </div>
        </div>
      ) : <form className="space-y-5" onSubmit={handleSubmit}>
        {!supabaseConfigured && !initialError ? (
          <p
            aria-live="polite"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
            role="status"
          >
            Supabase aún no está conectado. Completa las variables de entorno indicadas en el README para habilitar el acceso.
          </p>
        ) : null}
        {initialError && !noticeDismissed ? (
          <p
            aria-live="polite"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
            role="alert"
          >
            {initialError}
          </p>
        ) : null}
        {!isRegistering ? null : (
          <p className="rounded-xl border border-border bg-mist px-4 py-3 text-sm leading-6 text-muted-foreground">
            Después podrás agregar los datos de tu campo a tu ritmo. No necesitas tener un mapa ni una planilla.
          </p>
        )}

        <div>
          <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor={`${mode}-email`}>
            Correo electrónico
          </label>
          <input
            autoComplete="email"
            className="form-input"
            id={`${mode}-email`}
            name="email"
            placeholder="tucorreo@ejemplo.cl"
            required
            type="email"
          />
        </div>

        {isRegistering ? (
          <div>
            <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor={`${mode}-username`}>
              Nombre de usuario
            </label>
            <input
              autoComplete="username"
              className="form-input"
              id={`${mode}-username`}
              maxLength={24}
              minLength={3}
              name="username"
              pattern="[a-zA-Z0-9_]{3,24}"
              placeholder="ej. maria_campo"
              required
              type="text"
            />
            <p className="mt-1 text-xs text-muted-foreground">Usa entre 3 y 24 letras, números o guiones bajos.</p>
            <p className="mt-1 text-xs text-muted-foreground">Te saludaremos con este nombre; entrarás con tu correo.</p>
          </div>
        ) : null}

        <div>
          <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor={`${mode}-password`}>
            Contraseña
          </label>
          <div className="relative">
            <input
              autoComplete={isRegistering ? "new-password" : "current-password"}
              className="form-input pr-16"
              id={`${mode}-password`}
              minLength={isRegistering ? 8 : undefined}
              name="password"
              onChange={(event) => setPasswordValue(event.target.value)}
              placeholder="Ingresa tu contraseña"
              required
              type={showPassword ? "text" : "password"}
            />
            <button
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              className="absolute inset-y-0 right-2 inline-flex min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-mist hover:text-foreground focus-visible:outline-2 focus-visible:outline-forest"
              onClick={() => setShowPassword((visible) => !visible)}
              type="button"
            >
              {showPassword ? <EyeOff aria-hidden="true" size={20} /> : <Eye aria-hidden="true" size={20} />}
            </button>
          </div>
          {isRegistering ? (
            <ul aria-label="Requisitos de la contraseña" className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
              <PasswordRequirement met={passwordValue.length >= 8} text="8 caracteres como mínimo" />
              <PasswordRequirement met={/[A-Z]/.test(passwordValue)} text="Una letra mayúscula" />
              <PasswordRequirement met={/[a-z]/.test(passwordValue)} text="Una letra minúscula" />
              <PasswordRequirement met={/\d/.test(passwordValue)} text="Un número" />
              <PasswordRequirement met={hasPasswordSymbol(passwordValue)} text="Un símbolo (por ejemplo, !)" />
            </ul>
          ) : null}
        </div>

        {isRegistering ? (
          <div>
            <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor={`${mode}-password-confirmation`}>
              Repite tu contraseña
            </label>
            <div className="relative">
              <input
                autoComplete="new-password"
                className="form-input pr-16"
                id={`${mode}-password-confirmation`}
                name="password-confirmation"
                placeholder="Escribe la contraseña otra vez"
                required
                type={showPasswordConfirmation ? "text" : "password"}
              />
              <button
                aria-label={showPasswordConfirmation ? "Ocultar confirmación de contraseña" : "Mostrar confirmación de contraseña"}
                className="absolute inset-y-0 right-2 inline-flex min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-mist hover:text-foreground focus-visible:outline-2 focus-visible:outline-forest"
                onClick={() => setShowPasswordConfirmation((visible) => !visible)}
                type="button"
              >
                {showPasswordConfirmation ? <EyeOff aria-hidden="true" size={20} /> : <Eye aria-hidden="true" size={20} />}
              </button>
            </div>
          </div>
        ) : null}

        {errorMessage ? (
          <p
            aria-live="polite"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
            role="alert"
          >
            {errorMessage}
          </p>
        ) : null}
        {successMessage ? (
          <p
            aria-live="polite"
            className="rounded-xl border border-forest/20 bg-forest/5 px-4 py-3 text-sm leading-6 text-forest-dark"
            role="status"
          >
            {successMessage}
          </p>
        ) : null}

        <Button className="w-full" disabled={isSubmitting || !supabaseConfigured} type="submit">
          {isSubmitting
            ? "Conectando…"
            : isRegistering
              ? "Crear cuenta"
              : "Iniciar sesión"}
        </Button>
      </form>}
    </AuthPanel>
  );
}

function getAuthErrorMessage(message: string, mode: AuthMode): string {
  const normalizedMessage = message.toLowerCase();

  if (mode === "register" && (normalizedMessage.includes("profiles_username_lower_key") || normalizedMessage.includes("username"))) {
    return "Ese nombre de usuario ya está ocupado. Prueba con otro.";
  }

  if (mode === "register" && normalizedMessage.includes("database error saving new user")) {
    return "No pudimos crear la cuenta con esos datos. Revisa que el nombre de usuario esté libre e inténtalo otra vez.";
  }

  if (normalizedMessage.includes("invalid login credentials")) {
    return "El correo o la contraseña no son correctos.";
  }

  if (normalizedMessage.includes("email not confirmed")) {
    return "Confirma tu correo antes de iniciar sesión.";
  }

  if (normalizedMessage.includes("weak password") || normalizedMessage.includes("weak_password")) {
    return "La contraseña debe tener al menos 8 caracteres e incluir mayúscula, minúscula, número y símbolo.";
  }

  if (normalizedMessage.includes("at least") && normalizedMessage.includes("characters")) {
    return "La contraseña debe tener al menos 8 caracteres.";
  }

  if (normalizedMessage.includes("already registered") || normalizedMessage.includes("already been registered")) {
    return "Ya existe una cuenta con este correo. Inicia sesión.";
  }

  if (normalizedMessage.includes("rate limit")) {
    return "Demasiados intentos seguidos. Espera un minuto e inténtalo nuevamente.";
  }

  if (normalizedMessage.includes("invalid") && normalizedMessage.includes("email")) {
    return "Supabase no acepta este correo. Usa una dirección real (por ejemplo tucorreo+prueba@gmail.com).";
  }

  if (normalizedMessage.includes("signups not allowed") || normalizedMessage.includes("signup is disabled")) {
    return "El registro de cuentas está desactivado en Supabase.";
  }

  return mode === "register"
    ? "No se pudo crear la cuenta. Revisa los datos e inténtalo nuevamente."
    : "No se pudo iniciar sesión. Inténtalo nuevamente.";
}

function isStrongPassword(password: string): boolean {
  return password.length >= 8
    && /[A-Z]/.test(password)
    && /[a-z]/.test(password)
    && /\d/.test(password)
    && hasPasswordSymbol(password);
}

function hasPasswordSymbol(password: string): boolean {
  return [..."!@#$%^&*()_+-=[]{};':\"\\|<>?,./`~"].some((symbol) => password.includes(symbol));
}

function PasswordRequirement({ met, text }: { met: boolean; text: string }) {
  return (
    <li className={met ? "font-medium text-forest-dark" : undefined}>
      <span aria-hidden="true" className="mr-1">{met ? "✓" : "○"}</span>
      {text}
    </li>
  );
}
