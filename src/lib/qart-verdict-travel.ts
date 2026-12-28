import type { OwnTextVersion } from "./qart-own-text";
import type { ScanCheck } from "./qart-scan-check";

export function composeQArtVerdictParagraph(
  label: string,
  derived: OwnTextVersion,
  check: ScanCheck | null,
): string | null {
  if (derived.kind !== "version" || check === null) return null;
  return (
    `${label} needs QR version ${derived.version}, the minimum that ` +
    `holds ${derived.bytes} of ${derived.capacity} UTF-8 bytes at ` +
    `error correction M in ${derived.versionModules} × ` +
    `${derived.versionModules} modules. At ${check.printWidthMm} mm ` +
    `print width: ${check.statement} ` +
    `The case page is /portfolio/qart.`
  );
}

