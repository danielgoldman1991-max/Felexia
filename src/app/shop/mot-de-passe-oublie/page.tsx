import Link from "next/link";
import "@/styles/shop-till.css";
import { PasswordRecoveryForm } from "@/components/auth/password-recovery-form";

export const metadata = { title: "Mot de passe oublié · Felexia Shop", robots: { index: false, follow: false } };

export default function ShopPasswordPage() {
  return (
    <main className="shop-auth flex min-h-dvh items-center justify-center bg-[#f4f6fa] px-4 py-8 text-[#14213d]">
      <div className="w-full max-w-md rounded-2xl border border-[#d6dbe8] bg-white p-6">
        <Link href="/shop" className="text-lg font-semibold text-[#2454d8]">Felexia Shop</Link>
        <h1 className="mt-6 text-3xl font-semibold">Mot de passe oublié</h1>
        <p className="mt-2 text-base text-[#3d4b66]">Recevez un lien pour retrouver l&apos;accès à votre caisse.</p>
        <div className="mt-6">
          <PasswordRecoveryForm returnHref="/shop/connexion" />
        </div>
      </div>
    </main>
  );
}
