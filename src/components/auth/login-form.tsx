"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/lib/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";

const initialState: LoginState = {
  error: null,
};

export function LoginForm({ nextPath, forgotPath = "/mot-de-passe-oublie" }: { nextPath?: string; forgotPath?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input id="login-next" type="hidden" name="next" autoComplete="off" value={nextPath ?? ""} />
      <div>
        <label htmlFor="login-email" className="mb-2 block text-sm font-medium text-slate-700">E-mail</label>
        <Input
          id="login-email"
          name="email"
          type="email"
          placeholder="nom@entreprise.ma"
          autoComplete="email"
          required
        />
      </div>
      <div>
        <label htmlFor="login-password" className="mb-2 block text-sm font-medium text-slate-700">Mot de passe</label>
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      {state.error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Connexion..." : "Se connecter"}
      </Button>
      <Link href={forgotPath} className="flex min-h-11 items-center justify-center text-sm font-medium text-[var(--primary)]">Mot de passe oublié ?</Link>
    </form>
  );
}
