import { AccountMenu } from "@/components/account-menu";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Encabezado de GAMAC: marca y controles de la cuenta. */
export async function AppHeader({ userId, email }: { userId: string; email: string | null }) {
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase.from("profiles").select("username").eq("id", userId).maybeSingle();

  return (
    <header className="sticky top-0 z-[1100] border-b border-border bg-card/90 shadow-sm shadow-foreground/[0.03] backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
        <div className="flex min-w-0 items-center">
          <Brand />
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <AccountMenu email={email} username={profile?.username ?? null} />
        </div>
      </div>
    </header>
  );
}
