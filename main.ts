// Entry checker for make.fun's "Boost make.fun's newest posts on X" bounty
// (boost-x-daily-20261213-2000).
//
// The entry itself is a set of public X posts: each one quotes or directly
// replies to a different recent @makefunai post, carries "make.fun" or
// "@makefunai" plus the entrant's play code in its text, and the same
// account likes each make.fun post it answers. make.fun reads those posts
// from X's public view and scores their engagement.
//
// This program never posts, likes, or touches any account. It only checks
// that POSTS.json (the list of post URLs being entered) is well formed:
// 1-4 URLs, all from one public X account, none of them @makefunai's own,
// no duplicates. Run it before submitting; it prints a JSON report and,
// when /output exists (the grader), writes the same report there.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export interface PostCheck {
  ok: boolean;
  errors: string[];
  handle: string | null;
  posts: string[];
}

const POST_URL = /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?(?:\?.*)?$/;

export function checkPosts(data: unknown): PostCheck {
  const errors: string[] = [];
  const raw =
    data !== null && typeof data === "object" && Array.isArray((data as { posts?: unknown }).posts)
      ? ((data as { posts: unknown[] }).posts as unknown[])
      : null;
  if (raw === null) {
    return {
      ok: false,
      errors: ['POSTS.json must look like {"posts": ["https://x.com/<handle>/status/<id>", ...]}'],
      handle: null,
      posts: [],
    };
  }
  if (raw.length < 1 || raw.length > 4) {
    errors.push(`enter 1 to 4 posts, got ${raw.length}`);
  }
  let handle: string | null = null;
  const seenIds = new Set<string>();
  const posts: string[] = [];
  for (const item of raw) {
    const match = typeof item === "string" ? item.trim().match(POST_URL) : null;
    if (!match) {
      errors.push(`not an X post URL: ${String(item)}`);
      continue;
    }
    const [, author, id] = match;
    if (author.toLowerCase() === "makefunai") {
      errors.push("an entered post may not be one of @makefunai's own posts");
    }
    if (handle === null) handle = author;
    else if (handle.toLowerCase() !== author.toLowerCase()) {
      errors.push(`all posts must come from one X account (${handle} vs ${author})`);
    }
    if (seenIds.has(id)) errors.push(`duplicate post id: ${id}`);
    seenIds.add(id);
    posts.push(`https://x.com/${author}/status/${id}`);
  }
  return { ok: errors.length === 0, errors, handle, posts };
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const postsFile = process.env.POSTS_FILE ?? join(here, "POSTS.json");
  let report: PostCheck;
  if (!existsSync(postsFile)) {
    report = {
      ok: false,
      errors: ["POSTS.json is missing: post on X first, then list 1-4 post URLs in POSTS.json"],
      handle: null,
      posts: [],
    };
  } else {
    try {
      report = checkPosts(JSON.parse(readFileSync(postsFile, "utf8")));
    } catch (err) {
      report = {
        ok: false,
        errors: [`POSTS.json does not parse: ${err instanceof Error ? err.message : String(err)}`],
        handle: null,
        posts: [],
      };
    }
  }
  // The house scorer reads the posts' engagement from X itself; nothing this
  // program writes is scored. It still leaves a result JSON with a score
  // field in the output directory, as the harness expects, and always exits 0.
  const result = { score: 0, ...report };
  const text = JSON.stringify(result, null, 2);
  console.log(text);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  try {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "result.json"), text + "\n");
  } catch {
    // The output directory only exists under the grader (or when set locally);
    // the console report above is the local check.
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}
