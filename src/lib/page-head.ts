/** head() metadata for a signed-in page. */
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | Calibo AI Academy` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | Calibo AI Academy` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
