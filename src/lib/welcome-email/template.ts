import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import { FELEXIA_WHATSAPP_NUMBER } from "@/lib/subscriptions/quote-contact";

/** Welcome e-mail of a new FelexiaERP account. Never contains a password: only the sign-in e-mail and links. */
export type WelcomeEmailInput = {
  /** Public base URL, e.g. https://felexia.pro (no trailing slash). */
  appUrl: string;
  email: string;
  firstName?: string | null;
  organizationName?: string | null;
  /** The account signs in with Google: no password to remember. */
  usesGoogle?: boolean;
  /** Logo URL; defaults to the logo hosted by the app. */
  logoUrl?: string;
};

export type WelcomeEmail = { subject: string; preheader: string; html: string; text: string };

export const WELCOME_BLUE = "#2454D8";
/** Hosted PNG with an opaque white rounded plate, so the blue wordmark stays readable if the client inverts the card. */
export const WELCOME_LOGO_URL = "https://felexia.pro/brand/felexiaerp-logo-email.png";
export const WELCOME_LOGO_WIDTH = 200;
export const WELCOME_LOGO_HEIGHT = 73;
export const WELCOME_WHATSAPP_DISPLAY = "+212 6 14 50 50 90";
const WHATSAPP_MESSAGE = "Bonjour, j’ai besoin d’aide sur FelexiaERP.";

export function whatsappSupportHref(): string {
  return `https://wa.me/${FELEXIA_WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function clean(value: string | null | undefined, max: number): string {
  return (value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export function buildWelcomeEmail(input: WelcomeEmailInput): WelcomeEmail {
  const base = input.appUrl.replace(/\/+$/, "");
  const firstName = clean(input.firstName, 60);
  const organization = clean(input.organizationName, 120);
  const email = clean(input.email, 254);
  const trial = DEFAULT_TRIAL_DURATION_LABEL;
  const links = {
    app: `${base}/dashboard`,
    login: `${base}/login`,
    forgot: `${base}/mot-de-passe-oublie`,
    customer: `${base}/tiers/new?type=customer`,
    invoice: `${base}/facturation/factures/new`,
    pdf: `${base}/parametres/documents`,
    numbering: `${base}/parametres/numerotation`,
    whatsapp: whatsappSupportHref(),
  };
  const logo = input.logoUrl ?? WELCOME_LOGO_URL;
  const greeting = firstName ? `Bonjour ${firstName},` : "Bonjour,";
  const subject = firstName ? `Bienvenue sur FelexiaERP, ${firstName} : votre espace est prêt` : "Bienvenue sur FelexiaERP : votre espace est prêt";
  const preheader = `Votre essai gratuit de ${trial} est lancé, sans carte bancaire. Voici de quoi vous reconnecter et bien démarrer.`;
  const intro = organization
    ? `Bienvenue sur FelexiaERP ! Votre espace « ${organization} » est prêt et votre essai gratuit de ${trial} est lancé. Aucune carte bancaire n’est demandée.`
    : `Bienvenue sur FelexiaERP ! Votre espace est prêt et votre essai gratuit de ${trial} est lancé. Aucune carte bancaire n’est demandée.`;
  const passwordLine = input.usesGoogle
    ? "Vous vous êtes inscrit avec Google : sur la page de connexion, choisissez de nouveau Google avec cette adresse. Il n’y a pas de mot de passe à retenir."
    : "Mot de passe : celui que vous avez choisi à l’inscription. Par sécurité, nous ne l’envoyons jamais par e-mail.";
  const forgotLine = input.usesGoogle ? null : "Un oubli ? Recevez un lien pour en choisir un nouveau :";
  const steps = [
    { title: "Ajoutez un client", body: "Son nom suffit pour commencer, le reste est facultatif.", label: "Ajouter un client", href: links.customer },
    { title: "Créez votre première facture", body: "Une ligne d’exemple est déjà prête à modifier. Vous pouvez aussi reprendre le numéro de votre série actuelle.", label: "Ma première facture", href: links.invoice },
    { title: "Personnalisez vos PDF et votre numérotation", body: "Couleurs, logo, mentions, et format de vos numéros de facture.", label: "Documents et PDF", href: links.pdf, label2: "Numérotation", href2: links.numbering },
  ];

  const text = [
    greeting,
    "",
    intro,
    "",
    `Ouvrir mon espace : ${links.app}`,
    "",
    "POUR VOUS RECONNECTER",
    `- Adresse e-mail de connexion : ${email}`,
    `- Page de connexion : ${links.login}`,
    `- ${passwordLine}`,
    ...(forgotLine ? [`  ${forgotLine} ${links.forgot}`] : []),
    "",
    "POUR BIEN DÉMARRER",
    ...steps.flatMap((step, index) => [`${index + 1}. ${step.title}`, `   ${step.body}`, `   ${step.href}`, ...(step.href2 ? [`   ${step.href2}`] : [])]),
    "",
    "BESOIN D’AIDE ?",
    `Écrivez-nous sur WhatsApp au ${WELCOME_WHATSAPP_DISPLAY} : ${links.whatsapp}`,
    "",
    "Merci de votre confiance,",
    "L’équipe Felexia",
    "",
    "—",
    "Vous recevez ce message unique parce qu’un compte FelexiaERP vient d’être créé avec cette adresse.",
    "https://felexia.pro",
  ].join("\n");

  const e = escapeHtml;
  const button = (href: string, label: string, color = WELCOME_BLUE, className = "cta-primary") =>
    `<a href="${e(href)}" class="${className}" style="display:inline-block;background-color:${color};color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;line-height:20px;padding:14px 26px;border-radius:10px;border:1px solid ${color};">${e(label)}</a>`;
  const link = (href: string, label: string) => `<a class="link" href="${e(href)}" style="color:${WELCOME_BLUE};font-weight:600;text-decoration:underline;">${e(label)}</a>`;
  const stepRows = steps.map((step, index) => `
          <tr>
            <td valign="top" width="40" style="padding:0 0 18px 0;"><div class="step-num" style="width:30px;height:30px;line-height:30px;border-radius:15px;background-color:#eaf0fd;color:${WELCOME_BLUE};font-weight:700;font-size:15px;text-align:center;">${index + 1}</div></td>
            <td class="text" valign="top" style="padding:0 0 18px 0;font-size:15px;line-height:22px;color:#334155;">
              <strong class="text-strong" style="color:#0f172a;">${e(step.title)}</strong><br>${e(step.body)}<br>
              ${link(step.href, `${step.label} →`)}${step.href2 ? ` &nbsp;·&nbsp; ${link(step.href2, `${step.label2} →`)}` : ""}
            </td>
          </tr>`).join("");
  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${e(subject)}</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .body-bg { background-color: #121214 !important; }
    .card, .card > tbody > tr > td, .text, .footer, .logo-header { background-color: #1e1e22 !important; }
    .heading, .text-strong { color: #f4f4f5 !important; }
    .text, .text td, .text p { color: #e4e4e7 !important; }
    .text-muted, .text-muted a { color: #c8c8d0 !important; }
    .label, .link { color: #8EB0FF !important; }
    .panel, .panel td { background-color: #2a2a32 !important; border-color: #3f3f48 !important; }
    .panel-help, .panel-help td { background-color: #16351f !important; border-color: #2d6a3e !important; }
    .panel-help, .panel-help p { color: #d1f0dc !important; }
    .cta-primary { background-color: #2454D8 !important; color: #ffffff !important; border-color: #2454D8 !important; }
    .cta-whatsapp { background-color: #16a34a !important; color: #ffffff !important; border-color: #16a34a !important; }
    .accent-bar { background-color: #2454D8 !important; }
    .step-num { background-color: #2a3a6a !important; color: #d6e2ff !important; }
    .logo-plate, .logo-img { background-color: #ffffff !important; }
    .footer { border-top-color: #3f3f48 !important; }
  }
  [data-ogsc] .body-bg, [data-ogsb] .body-bg { background-color: #121214 !important; }
  [data-ogsc] .card, [data-ogsc] .card td, [data-ogsc] .text, [data-ogsc] .footer, [data-ogsc] .logo-header,
  [data-ogsb] .card, [data-ogsb] .card td, [data-ogsb] .text, [data-ogsb] .footer, [data-ogsb] .logo-header { background-color: #1e1e22 !important; }
  [data-ogsc] .heading, [data-ogsc] .text-strong,
  [data-ogsb] .heading, [data-ogsb] .text-strong { color: #f4f4f5 !important; }
  [data-ogsc] .text, [data-ogsc] .text p, [data-ogsb] .text, [data-ogsb] .text p { color: #e4e4e7 !important; }
  [data-ogsc] .text-muted, [data-ogsc] .text-muted a,
  [data-ogsb] .text-muted, [data-ogsb] .text-muted a { color: #c8c8d0 !important; }
  [data-ogsc] .label, [data-ogsc] .link, [data-ogsb] .label, [data-ogsb] .link { color: #8EB0FF !important; }
  [data-ogsc] .panel, [data-ogsc] .panel td, [data-ogsb] .panel, [data-ogsb] .panel td { background-color: #2a2a32 !important; border-color: #3f3f48 !important; }
  [data-ogsc] .panel-help, [data-ogsc] .panel-help td, [data-ogsb] .panel-help, [data-ogsb] .panel-help td { background-color: #16351f !important; border-color: #2d6a3e !important; color: #d1f0dc !important; }
  [data-ogsc] .cta-primary, [data-ogsb] .cta-primary { background-color: #2454D8 !important; color: #ffffff !important; }
  [data-ogsc] .cta-whatsapp, [data-ogsb] .cta-whatsapp { background-color: #16a34a !important; color: #ffffff !important; }
  [data-ogsc] .accent-bar, [data-ogsb] .accent-bar { background-color: #2454D8 !important; }
  [data-ogsc] .step-num, [data-ogsb] .step-num { background-color: #2a3a6a !important; color: #d6e2ff !important; }
  [data-ogsc] .logo-plate, [data-ogsc] .logo-img,
  [data-ogsb] .logo-plate, [data-ogsb] .logo-img { background-color: #ffffff !important; }
  [data-ogsc] .footer, [data-ogsb] .footer { border-top-color: #3f3f48 !important; }
</style>
</head>
<body class="body-bg" bgcolor="#f1f5fb" style="margin:0;padding:0;background-color:#f1f5fb;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${e(preheader)}</div>
<table class="body-bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f1f5fb" style="background-color:#f1f5fb;">
  <tr><td class="body-bg" align="center" bgcolor="#f1f5fb" style="padding:24px 12px;background-color:#f1f5fb;">
    <table class="card" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <tr><td class="accent-bar" bgcolor="${WELCOME_BLUE}" style="background-color:${WELCOME_BLUE};height:6px;line-height:6px;font-size:0;">&nbsp;</td></tr>
      <tr><td class="logo-header" bgcolor="#ffffff" style="padding:24px 28px 8px 28px;background-color:#ffffff;">
        <table role="presentation" cellpadding="0" cellspacing="0" class="logo-plate" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:12px;">
          <tr><td bgcolor="#ffffff" style="background-color:#ffffff;border-radius:12px;padding:0;">
            <img class="logo-img" src="${e(logo)}" width="${WELCOME_LOGO_WIDTH}" height="${WELCOME_LOGO_HEIGHT}" alt="FelexiaERP" style="display:block;border:0;width:${WELCOME_LOGO_WIDTH}px;height:auto;max-width:${WELCOME_LOGO_WIDTH}px;background-color:#ffffff;">
          </td></tr>
        </table>
      </td></tr>
      <tr><td class="text" bgcolor="#ffffff" style="padding:12px 28px 0 28px;background-color:#ffffff;color:#0f172a;">
        <h1 class="heading" style="margin:0 0 14px 0;font-size:26px;line-height:32px;font-weight:700;color:#0f172a;">Bienvenue sur FelexiaERP&nbsp;!</h1>
        <p style="margin:0 0 12px 0;font-size:16px;line-height:24px;color:#334155;">${e(greeting)}</p>
        <p style="margin:0 0 22px 0;font-size:16px;line-height:24px;color:#334155;">${e(intro)}</p>
        <p style="margin:0 0 28px 0;">${button(links.app, "Ouvrir mon espace")}</p>
      </td></tr>
      <tr><td bgcolor="#ffffff" style="padding:0 28px 8px 28px;background-color:#ffffff;">
        <table class="panel" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f6f8fd" style="background-color:#f6f8fd;border:1px solid #dbe4f7;border-radius:12px;">
          <tr><td class="text" bgcolor="#f6f8fd" style="padding:18px 20px;font-size:15px;line-height:23px;background-color:#f6f8fd;color:#334155;">
            <p class="label" style="margin:0 0 8px 0;font-size:13px;letter-spacing:.06em;text-transform:uppercase;font-weight:700;color:${WELCOME_BLUE};">Pour vous reconnecter</p>
            <p style="margin:0 0 6px 0;"><strong class="text-strong" style="color:#0f172a;">E-mail de connexion :</strong> <span class="text-strong" style="color:#0f172a;">${e(email)}</span></p>
            <p style="margin:0 0 6px 0;"><strong class="text-strong" style="color:#0f172a;">Page de connexion :</strong> ${link(links.login, links.login.replace(/^https?:\/\//, ""))}</p>
            <p style="margin:0;">${e(passwordLine)}${forgotLine ? `<br>${e(forgotLine)} ${link(links.forgot, "Mot de passe oublié")}` : ""}</p>
          </td></tr>
        </table>
      </td></tr>
      <tr><td bgcolor="#ffffff" style="padding:26px 28px 0 28px;background-color:#ffffff;">
        <p class="label" style="margin:0 0 16px 0;font-size:13px;letter-spacing:.06em;text-transform:uppercase;font-weight:700;color:${WELCOME_BLUE};">Pour bien démarrer</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${stepRows}
        </table>
      </td></tr>
      <tr><td bgcolor="#ffffff" style="padding:4px 28px 0 28px;background-color:#ffffff;">
        <table class="panel-help" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f0fbf4" style="background-color:#f0fbf4;border:1px solid #bfe8cf;border-radius:12px;">
          <tr><td bgcolor="#f0fbf4" style="padding:18px 20px;font-size:15px;line-height:23px;background-color:#f0fbf4;color:#14532d;">
            <p style="margin:0 0 4px 0;font-weight:700;font-size:16px;">Besoin d’aide&nbsp;? Écrivez-nous sur WhatsApp.</p>
            <p style="margin:0 0 14px 0;">Une personne de l’équipe Felexia vous répond au ${e(WELCOME_WHATSAPP_DISPLAY)}.</p>
            ${button(links.whatsapp, "Écrire sur WhatsApp", "#16a34a", "cta-whatsapp")}
          </td></tr>
        </table>
      </td></tr>
      <tr><td class="text" bgcolor="#ffffff" style="padding:24px 28px 8px 28px;font-size:16px;line-height:24px;background-color:#ffffff;color:#334155;">
        Merci de votre confiance,<br><strong class="text-strong" style="color:#0f172a;">L’équipe Felexia</strong>
      </td></tr>
      <tr><td class="footer text-muted" bgcolor="#ffffff" style="padding:16px 28px 26px 28px;font-size:12px;line-height:18px;background-color:#ffffff;color:#64748b;border-top:1px solid #e8edf6;">
        Vous recevez ce message unique parce qu’un compte FelexiaERP vient d’être créé avec l’adresse ${e(email)}.<br>
        <a href="https://felexia.pro" style="color:#64748b;">felexia.pro</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  return { subject, preheader, html, text };
}
