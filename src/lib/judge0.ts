import type { SupportedLanguage } from "@/lib/constants";
import { normalizeOutput, type Judge0CasePayload } from "@/lib/evaluation";

export { normalizeOutput };

type Judge0Language = { id: number; name: string };
type Judge0Result = Judge0CasePayload & { token?: string };

export type Judge0Limits = {
  executionTimeLimitMs?: number;
  memoryLimitKb?: number;
};

function baseUrl() {
  return (process.env.JUDGE0_BASE_URL || "https://ce.judge0.com").replace(
    /\/$/,
    "",
  );
}

function headers() {
  const result: Record<string, string> = { "Content-Type": "application/json" };
  const apiKey = process.env.JUDGE0_API_KEY;
  if (apiKey) {
    result[process.env.JUDGE0_API_KEY_HEADER || "X-Auth-Token"] = apiKey;
  }
  if (process.env.JUDGE0_RAPIDAPI_KEY) {
    result["X-RapidAPI-Key"] = process.env.JUDGE0_RAPIDAPI_KEY;
  }
  if (process.env.JUDGE0_RAPIDAPI_HOST) {
    result["X-RapidAPI-Host"] = process.env.JUDGE0_RAPIDAPI_HOST;
  }
  return result;
}

function encodeBase64(value: string): string {
  return Buffer.from(value, "utf8").toString("base64");
}

function decodeBase64(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return Buffer.from(value, "base64").toString("utf8");
  } catch {
    return value;
  }
}

function compareVersions(a: string, b: string) {
  const av = (a.match(/[0-9]+(?:\.[0-9]+)*/)?.[0] || "0")
    .split(".")
    .map(Number);
  const bv = (b.match(/[0-9]+(?:\.[0-9]+)*/)?.[0] || "0")
    .split(".")
    .map(Number);
  for (let i = 0; i < Math.max(av.length, bv.length); i++) {
    const diff = (av[i] || 0) - (bv[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

let languageCache: Promise<Record<SupportedLanguage, number>> | null = null;

export async function getLanguageIds(): Promise<
  Record<SupportedLanguage, number>
> {
  if (languageCache) return languageCache;

  languageCache = (async () => {
    const overrides = process.env.JUDGE0_LANGUAGE_IDS
      ? (JSON.parse(process.env.JUDGE0_LANGUAGE_IDS) as Record<string, number>)
      : {};

    if (
      overrides.C &&
      overrides["C++"] &&
      overrides.Python &&
      overrides.Java
    ) {
      return {
        C: Number(overrides.C),
        "C++": Number(overrides["C++"]),
        Python: Number(overrides.Python),
        Java: Number(overrides.Java),
      };
    }

    const response = await fetch(`${baseUrl()}/languages`, {
      headers: headers(),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(
        `Judge0 language discovery failed (${response.status}).`,
      );
    }
    const languages = (await response.json()) as Judge0Language[];

    const find = (key: SupportedLanguage, pattern: RegExp) => {
      if (overrides[key]) return Number(overrides[key]);
      const matches = languages.filter((item) => pattern.test(item.name));
      matches.sort((a, b) => compareVersions(b.name, a.name));
      if (!matches[0]) {
        throw new Error(
          `No active Judge0 language found for ${key}. Configure JUDGE0_LANGUAGE_IDS.`,
        );
      }
      return matches[0].id;
    };

    return {
      C: find("C", /^C\s*\(/i),
      "C++": find("C++", /^C\+\+\s*\(/i),
      Python: find("Python", /^Python\s*\(3/i),
      Java: find("Java", /^Java\s*\(/i),
    };
  })();

  try {
    return await languageCache;
  } catch (error) {
    languageCache = null;
    throw error;
  }
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function executeTestCase(
  sourceCode: string,
  language: SupportedLanguage,
  stdin: string,
  limits: Judge0Limits = {},
): Promise<Judge0Result> {
  const ids = await getLanguageIds();
  const cpuTimeSec = Math.min(
    15,
    Math.max(0.5, Number(limits.executionTimeLimitMs || 2000) / 1000),
  );
  const wallTimeSec = Math.min(20, Math.ceil(cpuTimeSec * 2 + 2));
  const memoryKb = Math.min(
    524_288,
    Math.max(16_384, Number(limits.memoryLimitKb || 256_000)),
  );

  const createResponse = await fetch(
    `${baseUrl()}/submissions?base64_encoded=true&wait=false`,
    {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        source_code: encodeBase64(sourceCode),
        language_id: ids[language],
        stdin: encodeBase64(stdin),
        cpu_time_limit: cpuTimeSec,
        cpu_extra_time: 1,
        wall_time_limit: wallTimeSec,
        memory_limit: memoryKb,
        max_processes_and_or_threads: 30,
        enable_network: false,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    },
  );

  if (!createResponse.ok) {
    const body = await createResponse.text();
    throw new Error(
      `Judge0 rejected the submission (${createResponse.status}): ${body.slice(0, 300)}`,
    );
  }

  const created = (await createResponse.json()) as { token?: string };
  if (!created.token) {
    throw new Error("Judge0 did not return a submission token.");
  }

  for (let attempt = 0; attempt < 40; attempt++) {
    await sleep(750);
    const resultResponse = await fetch(
      `${baseUrl()}/submissions/${created.token}?base64_encoded=true&fields=stdout,stderr,compile_output,message,time,memory,status,token`,
      {
        headers: headers(),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!resultResponse.ok) {
      throw new Error(
        `Judge0 result lookup failed (${resultResponse.status}).`,
      );
    }
    const raw = (await resultResponse.json()) as Judge0Result;
    if (raw.status && raw.status.id > 2) {
      return {
        ...raw,
        stdout: decodeBase64(raw.stdout),
        stderr: decodeBase64(raw.stderr),
        compile_output: decodeBase64(raw.compile_output),
        message: decodeBase64(raw.message),
      };
    }
  }

  throw new Error("Judge0 timed out while waiting for a result.");
}
