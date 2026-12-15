import "./landing-calm.css";

const moments = [
  {
    title: "Des factures prêtes à envoyer",
    line: "Logo, ICE, IF et RC, dès que vous les avez renseignés.",
    visual: "invoice" as const,
  },
  {
    title: "Chaque règlement à sa place",
    line: "Soldée, partielle, ou encore à recevoir.",
    visual: "payments" as const,
  },
  {
    title: "Votre TVA prête pour SIMPL",
    line: "Vous préparez le fichier. Vous le déposez vous-même.",
    visual: "vat" as const,
  },
];

export function LandingMoments() {
  return (
    <section id="essentiel" className="calm-moments" aria-labelledby="moments-title">
      <div className="marketing-container">
        <h2 id="moments-title">Le produit, au quotidien</h2>
        <div className="calm-moment-list">
          {moments.map((moment) => (
            <article key={moment.title}>
              <div>
                <h3>{moment.title}</h3>
                <p>{moment.line}</p>
              </div>
              {moment.visual === "invoice" ? <InvoiceCard /> : null}
              {moment.visual === "payments" ? <PaymentsCard /> : null}
              {moment.visual === "vat" ? <VatCard /> : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function InvoiceCard() {
  return (
    <figure className="calm-card">
      <div aria-hidden="true">
        <p className="calm-card-kicker">Facture · FAC-2611-00001</p>
        <p className="calm-card-who">Votre entreprise <span>Client · Atelier Nord</span></p>
        <dl>
          <div><dt>ICE</dt><dd>000000000000000</dd></div>
          <div><dt>IF</dt><dd>00000000</dd></div>
          <div><dt>RC</dt><dd>Exemple</dd></div>
        </dl>
        <p className="calm-card-total"><span>Total TTC</span><strong>1 200,00 MAD</strong></p>
      </div>
      <figcaption>Aperçu illustratif · données fictives</figcaption>
    </figure>
  );
}

function PaymentsCard() {
  const rows = [
    ["FAC-2611-00001", "Soldée", "done"],
    ["FAC-2611-00002", "Partiel", "partial"],
    ["FAC-2611-00003", "À recevoir", "open"],
  ] as const;
  return (
    <figure className="calm-card">
      <ul aria-hidden="true">
        {rows.map(([reference, status, tone]) => (
          <li key={reference}><span>{reference}</span><span className={`calm-status calm-status-${tone}`}>{status}</span></li>
        ))}
      </ul>
      <figcaption>Aperçu illustratif · données fictives</figcaption>
    </figure>
  );
}

function VatCard() {
  return (
    <figure className="calm-card">
      <div aria-hidden="true">
        <p className="calm-card-kicker">Déclaration de TVA</p>
        <p className="calm-card-who">Septembre · exemple</p>
        <p className="calm-card-file">EDI SIMPL-TVA</p>
        <p className="calm-card-note">Fichier à déposer par vos soins</p>
      </div>
      <figcaption>Aperçu illustratif · données fictives</figcaption>
    </figure>
  );
}
