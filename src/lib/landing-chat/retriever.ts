import { Document } from "@langchain/core/documents";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getOpenAI, openaiEmbeddingModel } from "./openai";

const LINK_RE = /Open Page:\s+(\/[^\s]*)/gi;
const META_TITLES = new Set([
  "What This Assistant Cannot Do",
  "Suggested Replies When Unsure",
]);
const BM25_K1 = 1.5;
const BM25_B = 0.75;

export type RetrievedChunk = {
  title: string;
  body: string;
  links: string[];
};

type KnowledgeIndex = {
  docs: Document[];
  avgLen: number;
  df: Map<string, number>;
  tokenized: string[][];
};

let index: KnowledgeIndex | null = null;

function knowledgePath() {
  return join(process.cwd(), "src/content/landing-knowledge.md");
}

export function loadLandingKnowledgeMarkdown(): string {
  return readFileSync(knowledgePath(), "utf8");
}

/** Split the knowledge file on ## headings so RAG returns whole topics fast. */
export function knowledgeToDocuments(markdown: string): Document[] {
  const sections = markdown.split(/^## /m).slice(1);
  return sections.map((section) => {
    const newline = section.indexOf("\n");
    const title = (newline === -1 ? section : section.slice(0, newline)).trim();
    const body = (newline === -1 ? "" : section.slice(newline + 1)).trim();
    const links = [...body.matchAll(LINK_RE)].map((m) => m[1]);
    return new Document({
      pageContent: `${title}\n\n${body}`,
      metadata: { title, links },
    });
  });
}

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9+#./-]+/g) ?? [];
}

function buildIndex(docs: Document[]): KnowledgeIndex {
  const df = new Map<string, number>();
  const tokenized = docs.map((doc) => tokenize(doc.pageContent));
  let totalLen = 0;
  for (const tokens of tokenized) {
    totalLen += tokens.length;
    for (const term of new Set(tokens)) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }
  return {
    docs,
    tokenized,
    df,
    avgLen: totalLen / Math.max(docs.length, 1),
  };
}

function getIndex(): KnowledgeIndex {
  if (process.env.NODE_ENV !== "production") {
    return buildIndex(knowledgeToDocuments(loadLandingKnowledgeMarkdown()));
  }
  if (!index) {
    index = buildIndex(knowledgeToDocuments(loadLandingKnowledgeMarkdown()));
  }
  return index;
}

const MIN_COSINE = 0.34;

let embedCache: { vectors: number[][]; count: number } | null = null;

function toChunk(doc: Document): RetrievedChunk {
  const title =
    typeof doc.metadata.title === "string" ? doc.metadata.title : "EmpHCM";
  const links = Array.isArray(doc.metadata.links)
    ? (doc.metadata.links as string[])
    : [];
  const body = doc.pageContent
    .replace(LINK_RE, "")
    .replace(`${title}\n\n`, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { title, body, links };
}

function cosine(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const d = Math.sqrt(na) * Math.sqrt(nb);
  return d ? dot / d : 0;
}

async function retrieveWithEmbeddings(
  query: string,
  docs: Document[]
): Promise<RetrievedChunk[] | null> {
  const openai = getOpenAI();
  if (!openai) return null;

  if (!embedCache || embedCache.count !== docs.length) {
    const input = docs.map((d) => d.pageContent.slice(0, 4000));
    const res = await openai.embeddings.create({
      model: openaiEmbeddingModel(),
      input,
    });
    const vectors = [...res.data]
      .sort((a, b) => a.index - b.index)
      .map((row) => row.embedding);
    embedCache = { vectors, count: docs.length };
  }

  const q = await openai.embeddings.create({
    model: openaiEmbeddingModel(),
    input: query.slice(0, 1000),
  });
  const qv = q.data[0]?.embedding;
  if (!qv) return [];

  const ranked = embedCache.vectors
    .map((v, i) => ({ i, score: cosine(qv, v) }))
    .sort((a, b) => b.score - a.score);

  const picked = ranked.filter((r) => r.score >= MIN_COSINE).slice(0, 2);
  return picked.map((r) => toChunk(docs[r.i]));
}

/** LangChain docs + OpenAI embeddings RAG (BM25 fallback). */
export async function retrieveLandingChunks(
  query: string
): Promise<RetrievedChunk[]> {
  const docs = knowledgeToDocuments(loadLandingKnowledgeMarkdown());
  try {
    const semantic = await retrieveWithEmbeddings(query, docs);
    if (semantic) return semantic;
  } catch (err) {
    console.warn("[landing-chat] embeddings failed, using BM25", err);
  }
  return retrieveBm25(query);
}

function retrieveBm25(query: string): RetrievedChunk[] {
  const kb = getIndex();
  const qTerms = tokenize(query);
  const n = kb.docs.length;
  const ranked = kb.tokenized
    .map((tokens, i) => {
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      const dl = tokens.length || 1;
      let score = 0;
      for (const term of qTerms) {
        const f = tf.get(term) ?? 0;
        if (!f) continue;
        const df = kb.df.get(term) ?? 0;
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        score +=
          idf *
          ((f * (BM25_K1 + 1)) /
            (f + BM25_K1 * (1 - BM25_B + BM25_B * (dl / kb.avgLen))));
      }
      return { score, i };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  const wantMeta = qTerms.some((t) =>
    ["cannot", "can't", "login", "absent", "salary", "payroll", "leave"].includes(
      t
    )
  );

  const picked: number[] = [];
  for (const r of ranked) {
    const title =
      typeof kb.docs[r.i].metadata.title === "string"
        ? kb.docs[r.i].metadata.title
        : "";
    if (!wantMeta && META_TITLES.has(title)) continue;
    picked.push(r.i);
    if (picked.length >= 2) break;
  }

  return picked.map((i) => toChunk(kb.docs[i]));
}
