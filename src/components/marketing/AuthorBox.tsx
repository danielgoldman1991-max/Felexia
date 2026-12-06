import Image from "next/image";
import { PUBLIC_AUTHOR } from "@/lib/content/author";
import styles from "@/components/marketing/author-box.module.css";

/** Visible author credit on public articles and guides. */
export function AuthorBox() {
  return (
    <aside className={styles.box} aria-label="Auteur">
      <Image
        src={PUBLIC_AUTHOR.imagePath}
        width={400}
        height={400}
        alt="My Abdelaziz Hadigui, fondateur de Felexia"
        sizes="64px"
        style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover" }}
      />
      <div className={styles.copy}>
        <p className={styles.name}>{PUBLIC_AUTHOR.name}</p>
        <p className={styles.role}>{PUBLIC_AUTHOR.jobTitle}</p>
        <a className={styles.link} href={PUBLIC_AUTHOR.linkedin} target="_blank" rel="noopener noreferrer">
          LinkedIn de {PUBLIC_AUTHOR.name}
        </a>
      </div>
    </aside>
  );
}
