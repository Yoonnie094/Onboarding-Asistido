import type { Metadata } from "next";
import { FirstFieldForm } from "@/features/onboarding/first-field-form";
import { requireAuthenticatedUser } from "@/lib/auth/require-user";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cuéntanos de tu campo · GAMAC",
};

export default async function OnboardingPage() {
  await requireAuthenticatedUser();
  return <FirstFieldForm />;
}
