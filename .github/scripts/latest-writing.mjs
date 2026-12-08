import { readFile, writeFile } from "node:fs/promises";

// gsubils.com publishes its writing as RSS 2.0, so the items are read straight from the XML.
const FEED_URL = "https://gsubils.com/rss.xml";
const README = new URL("../../README.md", import.meta.url);
const START = "<!-- writing:start -->";
const END = "<!-- writing:end -->";
const LIMIT = 5;

const response = await fetch(FEED_URL, { headers: { accept: "application/rss+xml" } });
if (!response.ok) throw new Error(`${FEED_URL} answered ${response.status}`);

const xml = await response.text();
const decode = (text) =>
  text
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
const field = (item, tag) => {
  const match = item.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return match ? decode(match[1]) : "";
};

const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
  .map(([, item]) => ({ title: field(item, "title"), url: field(item, "link"), date: new Date(field(item, "pubDate")) }))
  .filter((item) => item.title && item.url && !Number.isNaN(item.date.getTime()))
  .sort((a, b) => b.date - a.date);
if (items.length === 0) throw new Error("The feed has no writing");

const formatDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Madrid",
});
const escape = (text) => text.replace(/[[\]]/g, "\\$&");

const list = items
  .slice(0, LIMIT)
  .map((item) => `- [${escape(item.title)}](${item.url}) · <sub>${formatDate.format(item.date)}</sub>`)
  .join("\n");

const readme = await readFile(README, "utf8");
const start = readme.indexOf(START);
const end = readme.indexOf(END);
if (start === -1 || end < start) throw new Error("Can’t find the writing markers in the README");

const next = `${readme.slice(0, start + START.length)}\n${list}\n${readme.slice(end)}`;
if (next !== readme) await writeFile(README, next);
