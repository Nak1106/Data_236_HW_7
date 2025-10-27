import fetch from 'node-fetch';
import * as cheerio from 'cheerio';

export default async function policyRetriever({ url, query, k = 5 }) {
  const start = Date.now();
  try {
    const html = await (await fetch(url)).text();
    const $ = cheerio.load(html);
    const text = $('body').text().replace(/\s+/g, ' ').trim();

    // very simple relevance scoring: count query term hits
    const snippets = [];
    const window = 180;
    const lower = text.toLowerCase();
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);

    for (let i = 0; i < lower.length - window; i += window) {
      const chunk = text.slice(i, i + window);
      const score = tokens.reduce((acc, t) => acc + (chunk.toLowerCase().includes(t) ? 1 : 0), 0);
      if (score > 0) snippets.push({ text: chunk.trim(), source: url, score });
    }

    snippets.sort((a, b) => b.score - a.score);
    return {
      success: true,
      data: { passages: snippets.slice(0, k) },
      source: url,
      ts: new Date().toISOString(),
      latency_ms: Date.now() - start
    };
  } catch (error) {
    return { success: false, error: String(error), source: url, ts: new Date().toISOString() };
  }
}

