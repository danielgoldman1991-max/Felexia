import type { BlogArticle, BlogBlock, TextRun } from "@/lib/content/blog/types";

export function runText(run: TextRun): string {
  return typeof run === "string" ? run : run.label;
}

function blockText(block: BlogBlock): string {
  switch (block.type) {
    case "h2":
    case "h3":
      return block.text;
    case "p":
      return block.runs.map(runText).join(" ");
    case "ul":
      return block.items.map((item) => item.map(runText).join(" ")).join(" ");
    case "callout":
      return [block.title, ...(block.paragraphs ?? []).map((item) => item.map(runText).join(" ")), ...(block.items ?? [])].join(" ");
    case "table":
      return [block.caption, ...block.columns, ...block.rows.flat()].join(" ");
    case "checklist":
      return [block.title, ...block.items].join(" ");
    case "example":
      return [block.kicker, block.title, block.note, ...block.rows.flatMap((row) => [row.label, row.value, row.annotation])].join(" ");
    case "figure":
      return `${block.alt} ${block.caption}`;
    default:
      return "";
  }
}

/** Guide length, excluding the FAQ, the source list, the CTA and the legal disclaimer. */
export function articleWordCount(article: BlogArticle): number {
  const text = [article.essentials.join(" "), article.introduction.map(runText).join(" "), ...article.blocks.map(blockText)].join(" ");
  const words = text.replace(/[’']/g, "'").match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu);
  return words?.length ?? 0;
}

export function readingMinutes(article: BlogArticle): number {
  return Math.max(1, Math.round(articleWordCount(article) / 200));
}

export function formatBlogDate(isoDate: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${isoDate}T00:00:00Z`));
}

export function headings(article: BlogArticle): { id: string; text: string; level: 2 | 3 }[] {
  return article.blocks.flatMap((block) => block.type === "h2" || block.type === "h3" ? [{ id: block.id, text: block.text, level: block.type === "h2" ? 2 as const : 3 as const }] : []);
}

function blockWords(block: BlogBlock): number {
  const words = blockText(block).replace(/[’']/g, "'").match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu);
  return words?.length ?? 0;
}

/**
 * Where the invoice-template offer sits inside an article.
 * The slot is a level-2 heading boundary near 40% of the words,
 * and never before the second heading.
 */
export function leadMagnetInsertIndex(blocks: readonly BlogBlock[]): number {
  if (blocks.length === 0) return 0;
  const headings = blocks.flatMap((block, index) => block.type === "h2" ? [index] : []);
  const total = blocks.reduce((sum, block) => sum + blockWords(block), 0);
  const target = total * 0.4;
  let seen = 0;
  let levelTwo = 0;
  let crossed = blocks.length - 1;
  for (let index = 0; index < blocks.length; index += 1) {
    if (blocks[index].type === "h2") levelTwo += 1;
    seen += blockWords(blocks[index]);
    if (levelTwo >= 2 && seen >= target) {
      crossed = index;
      break;
    }
  }
  const second = headings[1];
  if (second === undefined) return Math.min(blocks.length, Math.max(1, Math.round(blocks.length * 0.4)));
  let section = second;
  for (const heading of headings) {
    if (heading <= crossed) section = heading;
  }
  if (section <= second) return headings[2] ?? blocks.length;
  return section;
}
