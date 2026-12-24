import { PlaywrightCrawler } from "@crawlee/playwright";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const env = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  GALAHUB_JOB_SECRET: z.string().min(24),
  MAX_PAGES_PER_SOURCE: z.coerce.number().int().min(1).max(100).default(30),
  MAX_SOURCES_PER_RUN: z.coerce.number().int().min(1).max(30).default(10),
  CRAWL_TIMEOUT_MS: z.coerce.number().int().min(5000).max(60000).default(25000),
}).parse(process.env);

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Source = { id: string; name: string; base_url: string };
type EventRecord = {
  title: string; category: "movie"|"sports"|"comedy"|"concert"|"theatre"|"experience"|"other";
  city: string|null; venue: string|null; starts_at: string|null; date_tba: boolean;
  summary: string|null; signal_status: "unconfirmed"; source_url: string;
  confidence: "unverified"; last_verified_at: string; booking_url: string|null; published: false;
};

const categoryFor = (text: string): EventRecord["category"] => {
  const t = text.toLowerCase();
  if (/movie|film|cinema|screening/.test(t)) return "movie";
  if (/cricket|ipl|football|tennis|sport|match|stadium/.test(t)) return "sports";
  if (/comedy|stand.?up|comic/.test(t)) return "comedy";
  if (/concert|music|gig|festival|live show/.test(t)) return "concert";
  if (/theatre|theater|play|drama/.test(t)) return "theatre";
  if (/experience|workshop|exhibition|adventure|museum/.test(t)) return "experience";
  return "other";
};

const clean = (s: string | null | undefined) => (s ?? "").replace(/\\s+/g, " ").trim().slice(0, 1200) || null;
const dateIso = (value: unknown): string | null => {
  if (!value || typeof value !== "string") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

async function extractEvents(page: any, pageUrl: string): Promise<any[]> {
  return await page.evaluate(({ pageUrl }) => {
    const out: any[] = [];
    const seen = new Set<string>();
    const push = (obj: any) => {
      const title = String(obj.name ?? obj.title ?? "").trim();
      if (!title || title.length < 4 || seen.has(title.toLowerCase())) return;
      seen.add(title.toLowerCase());
      const loc = obj.location;
      const address = loc?.address;
      const venue = typeof loc === "string" ? loc : (loc?.name ?? null);
      const city = typeof address === "string" ? address : (address?.addressLocality ?? null);
      const start = obj.startDate ?? obj.start_date ?? obj.date ?? null;
      const offer = Array.isArray(obj.offers) ? obj.offers[0] : obj.offers;
      out.push({
        title,
        description: obj.description ?? null,
        startDate: start,
        venue,
        city,
        url: obj.url ?? offer?.url ?? null,
        type: Array.isArray(obj["@type"]) ? obj["@type"].join(" ") : (obj["@type"] ?? ""),
      });
    };
    const walk = (v: any) => {
      if (!v || typeof v !== "object") return;
      if (Array.isArray(v)) return v.forEach(walk);
      const types = String(v["@type"] ?? "");
      if (/Event|ScreeningEvent|SportsEvent|TheaterEvent|MusicEvent/i.test(types)) push(v);
      Object.values(v).forEach(walk);
    };
    document.querySelectorAll('script[type="application/ld+json"]').forEach(s => {
      try { walk(JSON.parse(s.textContent || "null")); } catch {}
    });
    if (!out.length) {
      document.querySelectorAll("article, [class*='event'], [class*='Event'], [data-testid*='event']").forEach(el => {
        const titleEl = el.querySelector("h1,h2,h3,[class*='title'],[class*='name']");
        const title = titleEl?.textContent?.trim();
        if (!title || title.length < 4) return;
        const text = el.textContent?.replace(/\\s+/g, " ").trim() ?? "";
        const link = el.querySelector("a[href]") as HTMLAnchorElement | null;
        const time = el.querySelector("time[datetime]") as HTMLTimeElement | null;
        push({ name: title, description: text.slice(0, 500), startDate: time?.dateTime, url: link?.href ?? pageUrl });
      });
    }
    return out.map(x => ({...x, pageUrl}));
  }, { pageUrl });
}

type RobotsRule = { allow: boolean; path: string };
async function loadRobots(origin: string): Promise<RobotsRule[]> {
  const url = new URL("/robots.txt", origin);
  const response = await fetch(url, { headers: { "User-Agent": "GalaHubDiscoveryBot/1.0" }, signal: AbortSignal.timeout(8000) });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`robots.txt returned HTTP ${response.status}; refusing to crawl this source`);
  const lines = (await response.text()).split(/\\r?\\n/);
  const rules: RobotsRule[] = [];
  let applies = false;
  for (const raw of lines) {
    const line = raw.split("#", 1)[0].trim();
    if (!line || !line.includes(":")) continue;
    const [keyRaw, ...rest] = line.split(":");
    const key = keyRaw.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") {
      applies = value === "*" || /galahub/i.test(value);
    } else if (applies && (key === "allow" || key === "disallow") && value) {
      rules.push({ allow: key === "allow", path: value });
    }
  }
  return rules;
}
function robotsAllows(pathname: string, rules: RobotsRule[]): boolean {
  const matching = rules.filter(rule => pathname.startsWith(rule.path)).sort((a,b) => b.path.length-a.path.length);
  return matching.length === 0 || matching[0].allow;
}

async function run() {
  const { data: sources, error } = await supabase.from("event_sources")
    .select("id,name,base_url")
    .eq("is_active", true)
    .in("authorization_status", ["authorised", "public_permitted"])
    .limit(env.MAX_SOURCES_PER_RUN);
  if (error) throw error;
  if (!sources?.length) {
    console.log("No active sources with approved crawl permissions. Nothing crawled.");
    return;
  }

  for (const source of sources as Source[]) {
    const started = new Date().toISOString();
    const { data: runRow, error: runError } = await supabase.from("event_crawl_runs")
      .insert({ source_id: source.id, source_url: source.base_url, status: "running", started_at: started })
      .select("id").single();
    if (runError) { console.error(`Could not create crawl run for ${source.name}: ${runError.message}`); continue; }

    let pagesCrawled = 0;
    let eventsFound = 0;
    const root = new URL(source.base_url);\n    let robotsRules: RobotsRule[];\n    try { robotsRules = await loadRobots(root.origin); } catch (e) {\n      await supabase.from("event_crawl_runs").update({ status: "skipped", error_message: String(e).slice(0,1000), completed_at: new Date().toISOString() }).eq("id", runRow.id);\n      console.warn(`Skipping ${source.name}: robots policy could not be checked`);\n      continue;\n    }
    const crawler = new PlaywrightCrawler({
      maxRequestsPerCrawl: env.MAX_PAGES_PER_SOURCE,
      requestHandlerTimeoutSecs: Math.ceil(env.CRAWL_TIMEOUT_MS / 1000),
      launchContext: { launchOptions: { headless: true } },
      preNavigationHooks: [async ({ request, page }) => {
        const u = new URL(request.url);
        if (u.hostname !== root.hostname || !["http:", "https:"].includes(u.protocol)) throw new Error("Out-of-scope URL blocked");\n        if (!robotsAllows(u.pathname, robotsRules)) throw new Error("Blocked by robots.txt");
        await page.setExtraHTTPHeaders({ "User-Agent": "GalaHubDiscoveryBot/1.0 (+https://galahub.in/crawler-info)" });
      }],
      requestHandler: async ({ request, page, enqueueLinks }) => {
        pagesCrawled++;
        const records = await extractEvents(page, request.url);
        for (const item of records) {
          const title = clean(item.title);
          if (!title) continue;
          const record: EventRecord = {
            title,
            category: categoryFor(`${item.title} ${item.type} ${item.description ?? ""}`),
            city: clean(item.city), venue: clean(item.venue),
            starts_at: dateIso(item.startDate), date_tba: !dateIso(item.startDate),
            summary: clean(item.description), signal_status: "unconfirmed",
            source_url: `${request.url}#event-${String(item.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90)}`, confidence: "unverified",
            last_verified_at: new Date().toISOString(),
            booking_url: item.url && /^https?:\\/\\//i.test(item.url) ? item.url : null,
            published: false,
          };
          const { error: upsertError } = await supabase.from("events").upsert(record, { onConflict: "source_url", ignoreDuplicates: false });
          if (!upsertError) eventsFound++;
          else console.warn(`Event upsert skipped: ${upsertError.message}`);
        }
        await enqueueLinks({
          strategy: "same-domain",
          transformRequestFunction: (req) => {
            const u = new URL(req.url);
            if (u.hostname !== root.hostname) return false;
            if (/login|signup|account|cart|checkout|privacy|terms|support/i.test(u.pathname)) return false;
            return req;
          },
        });
      },
      failedRequestHandler: async ({ request }, error) => console.warn(`Failed ${request.url}: ${error.message}`),
    });
    try {
      await crawler.run([source.base_url]);
      await supabase.from("event_crawl_runs").update({
        status: "completed", pages_crawled: pagesCrawled, events_found: eventsFound,
        completed_at: new Date().toISOString(),
      }).eq("id", runRow.id);
      await supabase.from("event_sources").update({ last_checked_at: new Date().toISOString() }).eq("id", source.id);
      console.log(`Completed ${source.name}: ${pagesCrawled} pages, ${eventsFound} candidate events`);
    } catch (e) {
      await supabase.from("event_crawl_runs").update({
        status: "failed", pages_crawled: pagesCrawled, events_found: eventsFound,
        error_message: String(e).slice(0, 1000), completed_at: new Date().toISOString(),
      }).eq("id", runRow.id);
      console.error(`Source failed ${source.name}: ${String(e)}`);
    }
  }
}

run().catch((e) => { console.error(String(e)); process.exit(1); });
