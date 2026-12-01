import Link from "next/link";
import { redirect } from "next/navigation";
import "@/styles/shop-till.css";
import { RegisterAdminForm } from "@/components/auth/register-admin-form";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Inscription · Felexia Shop", robots: { index: false, follow: false } };

export default async function ShopSignupPage() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) redirect("/shop/app");
  } catch (error) {
    const digest = typeof error === "object" && error !== null && "digest" in error ? String((error as { digest?: string }).digest) : "";
    if (digest.includes("NEXT_REDIRECT")) throw error;
  }
  return (
    <main className="shop-auth flex min-h-dvh items-center justify-center bg-[#f4f6fa] px-4 py-8 text-[#14213d]" style={{ paddingBottom: "calc(32px + env(safe-area-inset-bottom))" }}>
      <div className="w-full max-w-md rounded-2xl border border-[#d6dbe8] bg-white p-6">
        <Link href="/shop" className="text-lg font-semibold text-[#2454d8]">Felexia Shop</Link>
        <h1 className="mt-6 text-3xl font-semibold">Créer une boutique</h1>
        <p className="mt-2 text-base text-[#3d4b66]">Un e-mail suffit. Le métier de la boutique se choisit juste après.</p>
        <div className="mt-6 space-y-4">
          <GoogleAuthButton mode="register" next="/shop/onboarding" />
          <RegisterAdminForm nextPath="/shop/app" onboardingPath="/shop/onboarding" loginPath="/shop/connexion" forgotPath="/shop/mot-de-passe-oublie" />
        </div>
        <p className="mt-6 text-sm">Déjà un compte ? <Link className="font-semibold text-[#2454d8]" href="/shop/connexion">Connexion</Link></p>
      </div>
    </main>
  );
}
