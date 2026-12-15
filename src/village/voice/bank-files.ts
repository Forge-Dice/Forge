import { readdirSync, readFileSync } from "node:fs";
import { makeBank, parseBlockFile, type Bank, type Block, type ParseIssue } from "./blocks.ts";

// Loads the text bank from content/stimmen/**/*.jsonl. In the single-file browser build the
// files are embedded and node:fs is the in-memory stand-in, so the same code runs on Pages.

export const BANK_DIR = new URL("../../../content/stimmen/", import.meta.url);

export type LoadedBank = { readonly bank: Bank; readonly files: readonly string[]; readonly issues: readonly ParseIssue[] };

export function loadBankFiles(dir: URL = BANK_DIR): LoadedBank {
  const files = (readdirSync(dir, { recursive: true }) as string[])
    .map((f) => f.replace(/\\/g, "/"))
    .filter((f) => f.endsWith(".jsonl"))
    .sort();
  const blocks: Block[] = [];
  const issues: ParseIssue[] = [];
  for (const f of files) {
    const r = parseBlockFile(f, readFileSync(new URL(f, dir), "utf8"));
    blocks.push(...r.blocks);
    issues.push(...r.issues);
  }
  return { bank: makeBank(blocks), files, issues };
}

let cached: Bank | null = null;
/** The bank the game uses; loaded once. Broken lines are skipped here (check:stimmen reports them). */
export function defaultBank(): Bank {
  cached ??= loadBankFiles().bank;
  return cached;
}
