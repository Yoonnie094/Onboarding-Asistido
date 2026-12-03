"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AccountMenu({ email, username }: { email: string | null; username: string | null }) {
  const [open, setOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;

    function closeOnOutside(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function signOut() {
    setIsSigningOut(true);
    setErrorMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } catch {
      setErrorMessage("No se pudo cerrar la sesión. Inténtalo nuevamente.");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Abrir menú de cuenta"
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1.5 text-sm font-semibold text-foreground shadow-sm transition hover:bg-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest sm:px-3"
        onClick={() => {
          setErrorMessage(null);
          setOpen((value) => !value);
        }}
        ref={triggerRef}
        type="button"
      >
        <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-mist text-xs font-bold text-forest">
          {username?.slice(0, 1).toUpperCase() ?? <UserRound size={15} />}
        </span>
        <span className="hidden max-w-36 truncate md:block">{username ?? "Mi cuenta"}</span>
        <ChevronDown aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} size={15} />
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-xl shadow-foreground/10" role="menu">
          <div className="border-b border-border px-3 py-2.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cuenta GAMAC</p>
            <p className="mt-1 truncate text-sm font-semibold text-foreground">{username ?? "Mi cuenta"}</p>
            {email ? <p className="truncate text-xs text-muted-foreground">{email}</p> : null}
          </div>
          <div className="py-1.5">
            <MenuLink href="/dashboard/perfil" icon={<UserRound aria-hidden="true" size={17} />} onSelect={() => setOpen(false)}>
              Ver perfil
            </MenuLink>
            <MenuLink href="/dashboard/configuracion" icon={<Settings aria-hidden="true" size={17} />} onSelect={() => setOpen(false)}>
              Configuración
            </MenuLink>
          </div>
          <div className="border-t border-border pt-1.5">
            {errorMessage ? <p className="px-3 py-2 text-xs font-medium text-red-700" role="alert">{errorMessage}</p> : null}
            <button
              className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
              disabled={isSigningOut}
              onClick={signOut}
              role="menuitem"
              type="button"
            >
              <LogOut aria-hidden="true" size={17} />
              {isSigningOut ? "Cerrando sesión…" : "Cerrar sesión"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  icon,
  onSelect,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-foreground transition hover:bg-mist"
      href={href}
      onClick={onSelect}
      role="menuitem"
    >
      <span className="text-muted-foreground">{icon}</span>
      {children}
    </Link>
  );
}
