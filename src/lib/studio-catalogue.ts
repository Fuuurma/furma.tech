import { HOME_PROJECTS } from "./home-projects.ts";
import { portfolioExampleFor } from "./portfolio-examples.ts";
import { STUDIO_DESCRIPTION } from "./metadata.ts";
import { siteOrigin } from "./site-origin.ts";
import { CONTACT_EMAIL } from "./contact-mailto.ts";

export const CATALOGUE_SCHEMA_VERSION = 1;

const STUDIO_NAME = "Furma.tech";
const STUDIO_LEGAL_ENTITY = "Furma.tech OÜ";

export interface StudioCatalogueExample {
  action: string;
  url: string;
}

export interface StudioCatalogueProduct {
  id: string;
  name: string;
  category: string;
  status: string;
  description: string;
  caseUrl: string;
  liveUrl: string | null;
  example: StudioCatalogueExample | null;
}

export interface StudioCatalogue {
  schemaVersion: typeof CATALOGUE_SCHEMA_VERSION;
  studio: {
    name: string;
    url: string;
    contactUrl: string;
    contactEmail: string;
    legalEntity: string;
    description: string;
  };
  products: StudioCatalogueProduct[];
}

function siteBase(origin: string | null | undefined): string {
  return (origin ?? siteOrigin() ?? "").replace(/\/+$/, "");
}

export function buildStudioCatalogue(
  origin?: string | null,
): StudioCatalogue {
  const base = siteBase(origin);
  return {
    schemaVersion: CATALOGUE_SCHEMA_VERSION,
    studio: {
      name: STUDIO_NAME,
      url: base,
      contactUrl: `${base}/#contact`,
      contactEmail: CONTACT_EMAIL,
      legalEntity: STUDIO_LEGAL_ENTITY,
      description: STUDIO_DESCRIPTION,
    },
    products: HOME_PROJECTS.map((project) => {
      const example = portfolioExampleFor(project.id);
      return {
        id: project.id,
        name: project.name,
        category: project.category,
        status: project.status,
        description: project.description,
        caseUrl: `${base}${project.href}`,
        liveUrl: project.live ?? null,
        example: example
          ? { action: example.action, url: `${base}${example.href}` }
          : null,
      };
    }),
  };
}

export function renderStudioCatalogueMarkdown(
  origin?: string | null,
): string {
  const catalogue = buildStudioCatalogue(origin);
  const lines: string[] = [
    `# ${catalogue.studio.name}`,
    "",
    `> ${catalogue.studio.description}`,
    "",
    `- URL: ${catalogue.studio.url}`,
    `- Legal entity: ${catalogue.studio.legalEntity}`,
    `- JSON catalogue: ${catalogue.studio.url}/catalogue.json`,
    `- Contact: ${catalogue.studio.contactUrl}`,
    `- Contact email: ${catalogue.studio.contactEmail}`,
    "",
    "## Products",
  ];

  for (const product of catalogue.products) {
    lines.push(
      "",
      `### ${product.name}`,
      "",
      `- Status: ${product.status}`,
      `- Category: ${product.category}`,
      `- Description: ${product.description}`,
      `- Case page: ${product.caseUrl}`,
    );
    if (product.liveUrl !== null) {
      lines.push(`- Live beta: ${product.liveUrl}`);
    }
    if (product.example !== null) {
      lines.push(
        `- Try example (${product.example.action}): ${product.example.url}`,
      );
    }
  }

  lines.push("");
  return lines.join("\n");
}
