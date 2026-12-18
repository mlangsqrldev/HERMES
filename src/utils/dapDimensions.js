/**
 * Canonical 5-Dimension Digital Authenticity Profile (DAP 1–5) definitions.
 * Single source of truth shared by ActivityParadata.vue (form + CARARE XML export),
 * markdownReportGenerator.js (Markdown/PDF reports), and BagIt documentation.
 */
export const DAP_DIMENSIONS = [
  {
    id: "DAP-1",
    num: 1,
    badgeColor: "badge-primary",
    phaseDe: "Referenz (vor der Digitalisierung)",
    phaseEn: "Reference (Pre-Capture)",
    shortDe: "DAP-1: Materielle Spuren und Merkmale",
    shortEn: "DAP-1: Material Traces and Features",
    titleDe:
      "Dimension 1 von 5: Materielle Spuren und Merkmale (Ausgangsbefund am Objekt)",
    titleEn:
      "Dimension 1 of 5: Material Traces and Features (Object Condition)",
    purposeDe:
      "Digital Authenticity Profile, Dimension 1 von 5: Materielle Spuren und Merkmale (Ausgangsbefund am Objekt)",
    purposeEn:
      "Digital Authenticity Profile, Dimension 1 of 5: Material Traces and Features (Object Condition)",
    hintDe:
      "Welche materiellen Spuren, Beschädigungen, Bearbeitungsspuren oder historischen Restaurierungen weist das physische Objekt auf?",
    hintEn:
      "Which material traces, damages, tool marks, or historical restorations are present on the physical object?",
    placeholderDe:
      "z. B. Abgebrochene rechte Hand, Bestoßungen am Gewand, Brandspuren auf der Rückseite, antike Drehspuren, historische Restaurierungskittung am Hals...",
    placeholderEn:
      "e.g. Broken right hand, chips along the drapery, burn marks on the reverse, historical restoration fills...",
  },
  {
    id: "DAP-2",
    num: 2,
    badgeColor: "badge-secondary",
    phaseDe: "Capture (während der Digitalisierung)",
    phaseEn: "Capture (During Digitisation)",
    shortDe: "DAP-2: Aufnahmeprozess und Erfassungsumfang",
    shortEn: "DAP-2: Acquisition Process and Coverage",
    titleDe: "Dimension 2 von 5: Aufnahmeprozess und Erfassungsumfang",
    titleEn: "Dimension 2 of 5: Acquisition Process and Coverage",
    purposeDe:
      "Digital Authenticity Profile, Dimension 2 von 5: Aufnahmeprozess und Erfassungsumfang",
    purposeEn:
      "Digital Authenticity Profile, Dimension 2 of 5: Acquisition Process and Coverage",
    hintDe:
      "Wie wurde das Objekt erfasst? Welche Bereiche blieben ausgespart oder abgeschattet (z. B. Standfläche, Hohlräume)?",
    hintEn:
      "How was the object captured? Which areas were omitted or occluded (e.g. base, cavities)?",
    placeholderDe:
      "z. B. 360°-Rundumerfassung mittels Streifenlichtscan; Standfläche aus Standsicherheitsgründen ausgespart; Innenhohlraum teilweise abgeschattet.",
    placeholderEn:
      "e.g. 360° capture using structured-light scanning; base omitted for stability; interior cavity partially occluded.",
  },
  {
    id: "DAP-3",
    num: 3,
    badgeColor: "badge-accent",
    phaseDe: "Representation (nach der Digitalisierung)",
    phaseEn: "Representation (Post-Capture)",
    shortDe: "DAP-3: Geometrie-Bearbeitung",
    shortEn: "DAP-3: Geometry Processing",
    titleDe: "Dimension 3 von 5: Geometrie-Bearbeitung",
    titleEn: "Dimension 3 of 5: Geometry Processing",
    purposeDe:
      "Digital Authenticity Profile, Dimension 3 von 5: Geometrie-Bearbeitung",
    purposeEn:
      "Digital Authenticity Profile, Dimension 3 of 5: Geometry Processing",
    hintDe:
      "Welche Eingriffe wurden an der 3D-Geometrie vorgenommen (z. B. Löcher geschlossen, Ausrichtung, Dezimierung, Glättung)?",
    hintEn:
      "Which operations were performed on the 3D geometry (e.g. hole filling, alignment, decimation, smoothing)?",
    placeholderDe:
      "z. B. Ausrichtung der Einzelscans per ICP, Entfernung von Messrauschen, geschlossene Löcher an der Standfläche, Dezimierung auf 250k Polygone für Web-Derivat.",
    placeholderEn:
      "e.g. ICP alignment of single scans, noise removal, watertight hole filling at the base, decimation to 250k polygons.",
  },
  {
    id: "DAP-4",
    num: 4,
    badgeColor: "badge-info",
    phaseDe: "Representation (nach der Digitalisierung)",
    phaseEn: "Representation (Post-Capture)",
    shortDe: "DAP-4: Textur, Shader und Material",
    shortEn: "DAP-4: Texture, Shader and Material",
    titleDe: "Dimension 4 von 5: Textur, Shader und Material",
    titleEn: "Dimension 4 of 5: Texture, Shader and Material",
    purposeDe:
      "Digital Authenticity Profile, Dimension 4 von 5: Textur, Shader und Material",
    purposeEn:
      "Digital Authenticity Profile, Dimension 4 of 5: Texture, Shader and Material",
    hintDe:
      "Wie wurden Texturen, Farben, Lichteffekte (Delighting) und Materialeigenschaften (PBR/Shader) erzeugt bzw. angepasst?",
    hintEn:
      "How were textures, colors, lighting (delighting), and material properties (PBR/shaders) generated or adjusted?",
    placeholderDe:
      "z. B. Farbkalibrierung mittels ColorChecker, Delighting der Texturkacheln, Normal-Map-Bake aus High-Poly-Mesh.",
    placeholderEn:
      "e.g. Color calibration using ColorChecker, delighting of texture tiles, normal map bake from high-poly mesh.",
  },
  {
    id: "DAP-5",
    num: 5,
    badgeColor: "badge-success",
    phaseDe: "Ergebnis / Bilanz",
    phaseEn: "Final Assessment",
    shortDe: "DAP-5: Abbildungsbilanz",
    shortEn: "DAP-5: Representation Balance",
    titleDe: "Dimension 5 von 5: Abbildungsbilanz",
    titleEn: "Dimension 5 of 5: Representation Balance",
    purposeDe: "Digital Authenticity Profile, Dimension 5 von 5: Abbildungsbilanz",
    purposeEn:
      "Digital Authenticity Profile, Dimension 5 of 5: Representation Balance",
    hintDe:
      "Abschließende Bewertung: Was bildet das digitale 3D-Modell authentisch ab und wo liegen bewusste Grenzen oder Abweichungen zum Original?",
    hintEn:
      "Final assessment: What does the digital 3D model represent authentically and where are intentional limits or deviations from the original?",
    placeholderDe:
      "z. B. Alle sichtbaren Oberflächenspuren und Beschädigungen sind maßstabsgetreu erhalten; lediglich die Standfläche wurde plan geschlossen.",
    placeholderEn:
      "e.g. All visible surface traces and damages are preserved to scale; only the base was closed flat.",
  },
];
