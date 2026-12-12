import { encode } from "uqr";

export interface ShareLink {
  label: string;
  href: string;
}

/** The share targets, in display order. Pure, so it is unit tested. */
export function shareLinks(profileUrl: string, name: string): ShareLink[] {
  const u = encodeURIComponent(profileUrl);
  const t = encodeURIComponent(name);
  return [
    { label: "X", href: `https://x.com/intent/tweet?url=${u}&text=${t}` },
    {
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    },
    { label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
    { label: "Email", href: `mailto:?subject=${t}&body=${u}` },
  ];
}

/** Modules of the QR code for `text`, without a border. `true` is dark. */
export function qrMatrix(text: string): boolean[][] {
  return encode(text, { border: 0 }).data;
}

/** Light modules around the code that scanners need. */
export const QR_QUIET_ZONE = 4;
