export type SignupLocale = "fr" | "ar";

export type SignupErrorView = {
  message: string;
  alreadyExists: boolean;
};

const COPY = {
  fr: {
    exists: "Un compte existe déjà avec cet email.",
    weak: "Le mot de passe est trop court ou trop simple. Utilisez 12 à 128 caractères, avec une lettre et un chiffre.",
    email: "Cette adresse email n'est pas valide.",
    rate: "Trop de tentatives. Réessayez dans quelques minutes.",
    generic: "La création du compte n'a pas abouti. Réessayez.",
  },
  ar: {
    exists: "يوجد حساب بهذا البريد مسبقا.",
    weak: "كلمة السر قصيرة أو بسيطة جدا. استعمل 12 حرفا على الأقل مع حرف ورقم.",
    email: "عنوان البريد غير صالح.",
    rate: "محاولات كثيرة. أعد المحاولة بعد بضع دقائق.",
    generic: "تعذر إنشاء الحساب. أعد المحاولة.",
  },
} as const;

export function mapSignupAuthError(error: { message?: string | null; code?: string | null }, locale: SignupLocale = "fr"): SignupErrorView {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  const text = COPY[locale];
  const alreadyExists = code === "user_already_exists" || code === "email_exists" || message.includes("already registered") || message.includes("already been registered") || message.includes("user already exists") || message.includes("email address already");
  if (alreadyExists) return { message: text.exists, alreadyExists: true };
  if (code === "weak_password" || message.includes("password")) return { message: text.weak, alreadyExists: false };
  if (code === "validation_failed" || message.includes("invalid email") || message.includes("unable to validate email")) return { message: text.email, alreadyExists: false };
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || message.includes("rate limit")) return { message: text.rate, alreadyExists: false };
  return { message: text.generic, alreadyExists: false };
}
