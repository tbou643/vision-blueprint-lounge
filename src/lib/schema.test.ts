/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { localBusinessSchema, GOOGLE_MAPS_URL } from "./schema";

test("business address, geo and id match the official listing", () => {
  assert.equal(localBusinessSchema["@id"], "https://nullpunkt.ca/#organization");
  assert.equal(localBusinessSchema.address.streetAddress, "2005 10 Ave SW");
  assert.equal(localBusinessSchema.address.postalCode, "T3C 0K4");
  assert.equal(localBusinessSchema.geo.latitude, 51.04439);
  assert.equal(localBusinessSchema.geo.longitude, -114.10732);
});

test("opening hours are Monday to Sunday, 07:00 to 19:30", () => {
  const [hours] = localBusinessSchema.openingHoursSpecification;
  assert.equal(hours.dayOfWeek.length, 7);
  assert.equal(hours.dayOfWeek[0], "Monday");
  assert.equal(hours.dayOfWeek[6], "Sunday");
  assert.equal(hours.opens, "07:00");
  assert.equal(hours.closes, "19:30");
});

test("sameAs includes the Google Maps place", () => {
  assert.ok(localBusinessSchema.sameAs.includes(
    "https://www.google.com/maps/place/?q=place_id:ChIJMZB2vbdvcVMRxZflL6JiURs",
  ));
  assert.equal(GOOGLE_MAPS_URL, "https://www.google.com/maps/place/?q=place_id:ChIJMZB2vbdvcVMRxZflL6JiURs");
});

test("static index.html business schema is identical to the shared schema", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => JSON.parse(m[1]));
  const business = blocks.find((b) => b["@id"] === "https://nullpunkt.ca/#organization");
  assert.deepEqual(business, JSON.parse(JSON.stringify(localBusinessSchema)));
});

test("visible address and llms.txt use the official address", () => {
  const llms = readFileSync(new URL("../../public/llms.txt", import.meta.url), "utf8");
  assert.ok(llms.includes("2005 10 Ave SW, Calgary, AB T3C 0K4, Canada"));
  assert.ok(!llms.includes("10th Avenue"));
});

test("article schema names the business as author and publisher with an absolute image", async () => {
  const { buildArticleSchema } = await import("./schema");
  const base = { id: "post", title: "T", excerpt: "E", date: "2026-11-04", image: "/assets/pic-abc.jpg" };
  const article = buildArticleSchema(base);
  assert.equal(article.image, "https://nullpunkt.ca/assets/pic-abc.jpg");
  assert.deepEqual(article.author, {
    "@type": "Organization",
    "@id": "https://nullpunkt.ca/#organization",
    name: "NullPunkt Solar Inc.",
  });
  assert.deepEqual(article.publisher, article.author);
  assert.equal(article.inLanguage, "en-CA");
  assert.equal(article.dateModified, "2026-11-04");
  assert.equal(buildArticleSchema({ ...base, updated: "2026-12-01" }).dateModified, "2026-12-01");
});
