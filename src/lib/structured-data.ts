import { HOME_PROJECTS, type HomeProject } from "./home-projects.ts";
import { STUDIO_DESCRIPTION } from "./metadata.ts";

type JsonLdObject = Record<string, unknown>;

export function buildStudioJsonLd(
  baseUrl: string,
  projects: readonly HomeProject[] = HOME_PROJECTS,
): JsonLdObject {
  if (typeof baseUrl !== "string" || baseUrl.trim() === "") {
    throw new TypeError("buildStudioJsonLd requires an explicit base URL");
  }
  const site = baseUrl.trim().replace(/\/+$/, "");
  const orgId = `${site}/#org`;
  const siteId = `${site}/#site`;
  const productsId = `${site}/#products`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: "Furma.tech OÜ",
        url: site,
        logo: `${site}/logo.svg`,
        description: STUDIO_DESCRIPTION,
      },
      {
        "@type": "WebSite",
        "@id": siteId,
        url: site,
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
            url: `${site}${project.href}`,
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

export function buildProductJsonLd(
  project: HomeProject,
  baseUrl: string,
): JsonLdObject {
  if (typeof baseUrl !== "string" || baseUrl.trim() === "") {
    throw new TypeError("buildProductJsonLd requires an explicit base URL");
  }
  const site = baseUrl.trim().replace(/\/+$/, "");
  const node: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${site}${project.href}#product`,
    name: project.name,
    description: project.description,
    applicationCategory: project.category,
    url: `${site}${project.href}`,
    creator: { "@id": `${site}/#org` },
  };
  if (project.live !== undefined) {
    node.sameAs = project.live;
  }
  return node;
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/&/g, "\\u0026")
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e");
}
