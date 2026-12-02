/**
 * Scaffolds the next weeknotes post into posts/<year>/weeknotes-MMDD-MMDD/.
 *
 *   deno run --allow-read=posts --allow-write=posts scripts/new-weeknotes.ts [--start YYYY-MM-DD] [--dry-run]
 *
 * By default the new week is the Monday–Sunday week right after the most
 * recent existing weeknotes post. Pass --start to pick a different Monday.
 */
import { parseArgs } from "jsr:@std/cli/parse-args";
import { expandGlobSync } from "jsr:@std/fs/expand-glob";
import * as path from "jsr:@std/path";

const DAY = 24 * 60 * 60 * 1000;
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const mmdd = (d: Date) => `${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

function parseDate(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) throw new Error(`Expected YYYY-MM-DD, got "${s}"`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}

// "September 28th"
const longDate = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${ordinal(d.getUTCDate())}`;

/** Start date (Monday) of the most recent weeknotes post, if any. */
function latestWeeknotesStart(): Date | null {
  let latest: Date | null = null;
  for (const entry of expandGlobSync("posts/*/weeknotes-*-*", { includeDirs: true })) {
    const m = /^weeknotes-(\d{2})(\d{2})-\d{4}$/.exec(entry.name);
    if (!m) continue;
    const year = Number(path.basename(path.dirname(entry.path)));
    const start = new Date(Date.UTC(year, +m[1] - 1, +m[2]));
    if (!latest || start > latest) latest = start;
  }
  return latest;
}

function indexMd(start: Date, end: Date, today: Date): string {
  const range = `${longDate(start)} to ${longDate(end)}, ${end.getUTCFullYear()}`;
  const rangeShort = `${longDate(start)} - ${longDate(end)}`;
  return `---
title: "Weeknotes: ${range}"
description: Various open source projects, tools, and ideas I worked on in the week of ${rangeShort}.
created_at: ${iso(today)}
draft: true
build: make dist
share_photo_url: ""
weeknotes:
  start: ${iso(start)}
  end: ${iso(end)}
  color: var(--ctp-mauve)
tags: [weeknotes]
---

<script type="module" src="./index.js"></script>

<svg id="hero"></svg>

<style>
  :root {
  --svg-bg: var(--ctp-crust);
  --hero-c1: var(--ctp-flamingo);
  --hero-c2: var(--ctp-pink);
  --hero-c3: var(--ctp-mauve);
  --hero-c4: var(--ctp-red);
  --hero-c5: var(--ctp-maroon);
  --hero-c6: var(--ctp-peach);
  --hero-c7: var(--ctp-yellow);
  --hero-c8: var(--ctp-green);
  --hero-c9: var(--ctp-teal);
  --hero-c10: var(--ctp-sky);
  --hero-c11: var(--ctp-sapphire);
  --hero-c12: var(--ctp-blue);
  --hero-c13: var(--ctp-lavender);
}
</style>

<br/>

> <i>**Note:** The words here are written by me, not AI! </i>

TODO intro

## TODO

## The upcoming week

- TODO
`;
}

// Options come from the \`weeknotes\` front matter, injected by build.tsx.
const INDEX_MJS = `import { calendarHero } from "../../../shared/calendar-hero.mjs";

calendarHero(document.querySelector("#hero"));
`;

const MAKEFILE = `dist: index.mjs ../../../shared/calendar-hero.mjs
\trm -rf $@ || true
\tmkdir $@
\tdeno bundle --minify $< -o $@/index.js
`;

function main() {
  const args = parseArgs(Deno.args, {
    string: ["start"],
    boolean: ["dry-run", "help"],
    alias: { h: "help", n: "dry-run" },
  });
  if (args.help) {
    console.log(
      "Usage: scripts/new-weeknotes.ts [--start YYYY-MM-DD] [--dry-run]\n\n" +
        "Scaffolds the weeknotes post for the week after the latest one,\n" +
        "or for the Monday given by --start.",
    );
    return;
  }

  let start: Date;
  if (args.start) {
    start = parseDate(args.start);
  } else {
    const latest = latestWeeknotesStart();
    if (!latest) throw new Error("No existing weeknotes post found; pass --start YYYY-MM-DD");
    start = new Date(latest.getTime() + 7 * DAY);
  }
  if (start.getUTCDay() !== 1) {
    console.warn(`%cwarning:%c ${iso(start)} is not a Monday`, "color: yellow", "");
  }
  const end = new Date(start.getTime() + 6 * DAY);
  const now = new Date();
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  const dir = path.join("posts", String(start.getUTCFullYear()), `weeknotes-${mmdd(start)}-${mmdd(end)}`);
  try {
    Deno.statSync(dir);
    throw new Error(`${dir} already exists`);
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }

  const files: Record<string, string> = {
    "index.md": indexMd(start, end, today),
    "index.mjs": INDEX_MJS,
    "Makefile": MAKEFILE,
  };

  if (args["dry-run"]) {
    for (const [name, contents] of Object.entries(files)) {
      console.log(`--- ${path.join(dir, name)}\n${contents}`);
    }
    return;
  }

  Deno.mkdirSync(dir, { recursive: true });
  for (const [name, contents] of Object.entries(files)) {
    Deno.writeTextFileSync(path.join(dir, name), contents);
    console.log(`%c✓%c ${path.join(dir, name)}`, "color: green", "color: unset");
  }
}

if (import.meta.main) {
  try {
    main();
  } catch (e) {
    console.error(`%cerror:%c ${(e as Error).message}`, "color: red", "");
    Deno.exit(1);
  }
}
