import { HOME_PROJECTS, type HomeProject } from "./home-projects.ts";
import { STUDIO_DESCRIPTION } from "./metadata.ts";

type JsonLdObject = Record<string, unknown>;

export function buildStudioJsonLd(
  projects: readonly HomeProject[] = HOME_PROJECTS,
  baseUrl = "https://furma.tech",
): JsonLdObject {
  const orgId = `${baseUrl}/#org`;
  const siteId = `${baseUrl}/#site`;
  const productsId = `${baseUrl}/#products`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: "Furma.tech OÜ",
        url: baseUrl,
        logo: `${baseUrl}/logo.svg`,
        description: STUDIO_DESCRIPTION,
      },
      {
        "@type": "WebSite",
        "@id": siteId,
        url: baseUrl,
        name: "Furma.tech",
        publisher: { "@id": orgId },
      },
      {
        "@type": "ItemList",
        "@id": productsId,
        numberOfItems: projects.length,
        itemListElement: projects.map((project, index) => {
          const item: JsonLdObject = {
            "@type": "SoftwareApplication",
            name: project.name,
            description: project.description,
            applicationCategory: project.category,
            url: `${baseUrl}${project.href}`,
            creator: { "@id": orgId },
          };
          if (project.live !== undefined) {
            item.sameAs = project.live;
          }
          return {
            "@type": "ListItem",
            position: index + 1,
            item,
          };
        }),
      },
    ],
  };
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/&/g, "\\u0026")
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e");
}
