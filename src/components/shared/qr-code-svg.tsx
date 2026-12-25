import React from "react";

interface QrCodeSvgProps {
  className?: string;
}

/**
 * Placeholder grafis QRIS vektor tajam (high-contrast untuk keterbacaan outdoor)
 */
export function QrCodeSvg({ className = "w-48 h-48" }: QrCodeSvgProps) {
  return (
    <svg
      viewBox="0 0 210 210"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Kode QRIS Pantai Wedi Awu"
    >
      <rect width="210" height="210" rx="12" fill="#FFFFFF" />
      {/* Top-Left Finder */}
      <rect x="14" y="14" width="52" height="52" rx="4" stroke="#0F172A" strokeWidth="8" />
      <rect x="28" y="28" width="24" height="24" rx="2" fill="#0F172A" />
      {/* Top-Right Finder */}
      <rect x="144" y="14" width="52" height="52" rx="4" stroke="#0F172A" strokeWidth="8" />
      <rect x="158" y="28" width="24" height="24" rx="2" fill="#0F172A" />
      {/* Bottom-Left Finder */}
      <rect x="14" y="144" width="52" height="52" rx="4" stroke="#0F172A" strokeWidth="8" />
      <rect x="28" y="158" width="24" height="24" rx="2" fill="#0F172A" />

      {/* Deterministic QR Data Modules */}
      <g fill="#0F172A">
        <rect x="82" y="16" width="12" height="12" />
        <rect x="106" y="16" width="12" height="12" />
        <rect x="94" y="28" width="12" height="12" />
        <rect x="118" y="28" width="12" height="12" />
        <rect x="82" y="40" width="24" height="12" />
        <rect x="118" y="52" width="12" height="12" />
        <rect x="82" y="64" width="12" height="12" />
        <rect x="106" y="64" width="24" height="12" />

        <rect x="16" y="82" width="12" height="12" />
        <rect x="40" y="82" width="24" height="12" />
        <rect x="28" y="94" width="12" height="12" />
        <rect x="52" y="94" width="12" height="24" />
        <rect x="16" y="106" width="24" height="12" />
        <rect x="28" y="118" width="12" height="12" />

        <rect x="82" y="82" width="24" height="24" rx="2" />
        <rect x="118" y="82" width="12" height="24" />
        <rect x="144" y="82" width="24" height="12" />
        <rect x="180" y="82" width="14" height="12" />
        <rect x="156" y="94" width="24" height="12" />
        <rect x="132" y="106" width="24" height="12" />
        <rect x="170" y="106" width="24" height="12" />

        <rect x="82" y="118" width="12" height="24" />
        <rect x="106" y="118" width="24" height="12" />
        <rect x="94" y="142" width="24" height="12" />
        <rect x="130" y="130" width="14" height="24" />
        <rect x="156" y="130" width="24" height="24" rx="2" />
        <rect x="186" y="142" width="10" height="24" />

        <rect x="82" y="166" width="14" height="28" />
        <rect x="106" y="166" width="24" height="12" />
        <rect x="118" y="182" width="24" height="12" />
        <rect x="144" y="166" width="12" height="12" />
        <rect x="166" y="170" width="28" height="24" rx="2" />
      </g>
    </svg>
  );
}
