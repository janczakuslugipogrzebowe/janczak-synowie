export type AuditStatus = "ok" | "warning" | "error" | "skip";
export type AuditCheck = {
  id: string;
  group: string;
  status: AuditStatus;
  label: string;
  detail: string;
  path: string;
  imageKey?: string;
  sourcePages?: string[];
};
export type AuditedPage = {
  path: string;
  status: number | null;
  title: string;
  description: string;
  canonical: string;
  index: boolean | null;
  links: string[];
  checks: AuditCheck[];
  images: string[];
  soft404?: boolean;
  contentFingerprint?: string;
  externalLinks?: string[];
  imageUses?: { key: string; alt: string; decorative: boolean }[];
};
export type AuditBatch = {
  origin: string;
  pages: AuditedPage[];
  checks: AuditCheck[];
  sitemap: string[] | null;
};
