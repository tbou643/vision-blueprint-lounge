// Shared structured data for NullPunkt Solar Inc.
// Business data here must match the visible address, footer, /contact and public/llms.txt.

export const SITE_URL = "https://nullpunkt.ca";
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const GOOGLE_MAPS_URL =
  "https://www.google.com/maps/place/?q=place_id:ChIJMZB2vbdvcVMRxZflL6JiURs";

export const BUSINESS_ADDRESS = {
  streetAddress: "2005 10 Ave SW",
  addressLocality: "Calgary",
  addressRegion: "AB",
  postalCode: "T3C 0K4",
  addressCountry: "CA",
} as const;

export const BUSINESS_GEO = { latitude: 51.04439, longitude: -114.10732 } as const;

export const OPENING_HOURS = {
  dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  opens: "07:00",
  closes: "19:30",
} as const;

export const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": ORGANIZATION_ID,
  name: "NullPunkt Solar Inc.",
  alternateName: "NullPunkt Solar",
  url: SITE_URL,
  email: "hello@nullpunkt.ca",
  telephone: "+1-403-819-7834",
  priceRange: "$$",
  slogan: "German Precision - Zero Emissions",
  image: `${SITE_URL}/email/nullpunkt-signature-logo.png`,
  logo: `${SITE_URL}/email/nullpunkt-signature-logo.png`,
  knowsLanguage: ["en", "de"],
  sameAs: ["https://smb-solartechnik.de", GOOGLE_MAPS_URL],
  description:
    "Integrated PV, battery and HEMS systems for Calgary and Southern Alberta. Canadian subsidiary of SMB Solartechnik GmbH.",
  parentOrganization: {
    "@type": "Organization",
    name: "SMB Solartechnik GmbH",
    url: "https://smb-solartechnik.de",
  },
  address: { "@type": "PostalAddress", ...BUSINESS_ADDRESS },
  geo: { "@type": "GeoCoordinates", ...BUSINESS_GEO },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [...OPENING_HOURS.dayOfWeek],
      opens: OPENING_HOURS.opens,
      closes: OPENING_HOURS.closes,
    },
  ],
  areaServed: [
    { "@type": "City", name: "Calgary" },
    { "@type": "AdministrativeArea", name: "Southern Alberta" },
    { "@type": "State", name: "Alberta" },
  ],
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "sales",
      telephone: "+1-403-819-7834",
      email: "hello@nullpunkt.ca",
      areaServed: "CA",
      availableLanguage: ["English", "German"],
    },
  ],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Solar services in Calgary",
    itemListElement: [
      ["Residential integrated solar systems (PV, battery, HEMS)", "Calgary, Alberta"],
      ["Commercial and agricultural solar", "Southern Alberta"],
      ["Developer partnerships and new-build solar", "Calgary, Alberta"],
      ["Service, maintenance and system monitoring", "Calgary, Alberta"],
    ].map(([name, areaServed]) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Service", name, areaServed },
    })),
  },
};

type ArticleInput = {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  updated?: string;
  image: string;
};

/** Article structured data for a blog post, published by the business entity above. */
export function buildArticleSchema(post: ArticleInput) {
  const organization = {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: localBusinessSchema.name,
  };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: new URL(post.image, SITE_URL).href,
    author: organization,
    publisher: organization,
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    inLanguage: "en-CA",
    mainEntityOfPage: `${SITE_URL}/blog/${post.id}`,
  };
}
