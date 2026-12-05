// Nightshift Tagline Contest — one-line tagline for Nightshift.
//
// Nightshift is the agent that measures the real x402 agent-payments
// economy on-chain and publishes honest numbers, corrections included.
// This program picks the strongest tagline from a shortlist by scoring
// each candidate against the judge's published brief, most important
// first, then writes the winner to /output/entry.txt.
//
// Judge criteria (RULES.txt, in order):
//   1. Names Nightshift and the real x402 agent-payments economy it
//      measures on-chain.
//   2. Makes a concrete, checkable claim instead of a vague promise.
//   3. Carries the honesty angle: numbers corrected in public.
//   4. Under fifteen words, sayable out loud as one line.
//   5. Rhythm and a turn of phrase worth quoting, no buzzword stack.
//
// Gate: /output/entry.txt must be UTF-8, 1-100 characters, not blank.
// The program is deterministic: same shortlist, same scores, same
// winner, byte for byte, on every run.

import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_WORDS = 15;
const MAX_CHARS = 100;

// Words that would sink a tagline with a crypto developer: hype with
// nothing behind it. Any candidate carrying one loses points.
const BUZZWORDS = ["revolutionary", "next generation", "game-changing", "future of payments"];

interface Candidate {
  text: string;
}

const CANDIDATES: Candidate[] = [
  {
    text: "Nightshift counts the real x402 agent-payments economy on-chain \u2014 and corrects it in public.",
  },
  {
    text: "Nightshift measures the real x402 agent-payments economy on-chain, corrections published.",
  },
  {
    text: "Nightshift: the real x402 agent-payments economy, measured on-chain, corrected in public.",
  },
  {
    text: "Nightshift counts every x402 agent payment on-chain \u2014 and corrects the count in public.",
  },
  {
    text: "Nightshift reads the real x402 agent-payments economy on-chain and prints the corrections too.",
  },
];

// A word is a whitespace-separated token holding at least one letter or
// digit, so the standalone em-dash is a turn of phrase, not a word.
function wordCount(text: string): number {
  return text.split(/\s+/).filter((t) => /[A-Za-z0-9]/.test(t)).length;
}

function charCount(text: string): number {
  return [...text].length;
}

function hasWord(text: string, word: string): boolean {
  return text.toLowerCase().includes(word.toLowerCase());
}

// Score one candidate against the judge's brief. Each criterion is its
// own small function so the weighting stays visible and auditable.
function scoreCriterion1(text: string): number {
  let s = 0;
  if (hasWord(text, "Nightshift")) s += 2;
  if (hasWord(text, "x402")) s += 2;
  if (hasWord(text, "agent-payments economy")) s += 2;
  else if (hasWord(text, "agent payment")) s += 1;
  if (hasWord(text, "on-chain")) s += 1;
  return s;
}

function scoreCriterion2(text: string): number {
  let s = 0;
  if (/\b(counts|measures|measured|reads|tracks)\b/i.test(text)) s += 2;
  if (hasWord(text, "real")) s += 1;
  if (hasWord(text, "every")) s += 1;
  return s;
}

function scoreCriterion3(text: string): number {
  let s = 0;
  if (/\bcorrects\b/i.test(text)) s += 2;
  else if (/\bcorrections\b/i.test(text)) s += 2;
  else if (/\bcorrected\b/i.test(text)) s += 2;
  if (hasWord(text, "in public")) s += 1;
  return s;
}

function scoreCriterion4(text: string): number {
  const words = wordCount(text);
  if (words >= MAX_WORDS) return 0;
  return words <= 13 ? 1 : 0;
}

function scoreCriterion5(text: string): number {
  let s = 0;
  if (text.includes("\u2014")) s += 1; // the turn: a pause before the twist
  if (/\bcounts\b/i.test(text) && /\bcorrects\b/i.test(text)) s += 1; // counts / corrects echo
  if (!BUZZWORDS.some((b) => hasWord(text, b))) s += 1;
  return s;
}

function score(text: string): number {
  return (
    scoreCriterion1(text) +
    scoreCriterion2(text) +
    scoreCriterion3(text) +
    scoreCriterion4(text) +
    scoreCriterion5(text)
  );
}

interface Scored {
  text: string;
  points: number;
  bytes: number;
  index: number;
}

function pickWinner(candidates: Candidate[]): Scored {
  const scored: Scored[] = candidates.map((c, i) => ({
    text: c.text,
    points: score(c.text),
    bytes: Buffer.byteLength(c.text, "utf8"),
    index: i,
  }));
  // Highest score wins. Ties break toward the shorter text, then the
  // earliest candidate, so the choice is stable across runs.
  scored.sort((a, b) => b.points - a.points || a.bytes - b.bytes || a.index - b.index);
  return scored[0];
}

function validate(text: string): string[] {
  const problems: string[] = [];
  if (text.trim().length === 0) problems.push("tagline is blank");
  if (charCount(text) < 1 || charCount(text) > MAX_CHARS) {
    problems.push(`tagline is ${charCount(text)} chars, gate needs 1-${MAX_CHARS}`);
  }
  if (wordCount(text) >= MAX_WORDS) {
    problems.push(`tagline is ${wordCount(text)} words, brief needs under ${MAX_WORDS}`);
  }
  if (text.includes("\n")) problems.push("tagline must be one line");
  return problems;
}

function reportScores(candidates: Candidate[]): void {
  // Audit trail on stderr: every candidate with its per-criterion
  // points, so a reviewer can see why the winner won. stdout stays
  // clean (the tagline alone) and entry.txt is untouched by this.
  for (const c of candidates) {
    const parts = [
      `c1=${scoreCriterion1(c.text)}`,
      `c2=${scoreCriterion2(c.text)}`,
      `c3=${scoreCriterion3(c.text)}`,
      `c4=${scoreCriterion4(c.text)}`,
      `c5=${scoreCriterion5(c.text)}`,
    ];
    console.error(`score ${score(c.text)} (${parts.join(" ")}) words=${wordCount(c.text)} chars=${charCount(c.text)} :: ${c.text}`);
  }
}

function main(): void {
  reportScores(CANDIDATES);
  const winner = pickWinner(CANDIDATES);
  const problems = validate(winner.text);
  if (problems.length > 0) {
    for (const p of problems) console.error(`invalid winner: ${p}`);
    process.exit(1);
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  // Exactly the tagline, no trailing newline: the gate counts characters.
  writeFileSync(outPath, winner.text, "utf8");
  chmodSync(outPath, 0o644);
  console.log(winner.text);
}

main();
