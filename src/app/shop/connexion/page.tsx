import Link from "next/link";
import "@/styles/shop-till.css";
import { LoginForm } from "@/components/auth/login-form";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

export const metadata = { title: "Connexion · Felexia Shop", robots: { index: false, follow: false } };

export default function ShopLoginPage() {
  return (
    <main className="shop-auth flex min-h-dvh items-center justify-center bg-[#f4f6fa] px-4 py-8 text-[#14213d]" style={{ paddingBottom: "calc(32px + env(safe-area-inset-bottom))" }}>
      <div className="w-full max-w-md rounded-2xl border border-[#d6dbe8] bg-white p-6">
        <Link href="/shop" className="text-lg font-semibold text-[#2454d8]">Felexia Shop</Link>
        <h1 className="mt-6 text-3xl font-semibold">Connexion</h1>
        <p className="mt-2 text-base text-[#3d4b66]">Le même compte Felexia ouvre votre caisse.</p>
        <div className="mt-6 space-y-4">
          <GoogleAuthButton mode="login" next="/shop/app" />
          <LoginForm nextPath="/shop/app" forgotPath="/shop/mot-de-passe-oublie" />
        </div>
        <p className="mt-6 text-sm">Pas encore de boutique ? <Link className="font-semibold text-[#2454d8]" href="/shop/inscription">Créer une boutique</Link></p>
      </div>
    </main>
  );
}
