import { useState } from "react";

interface PolicyDialogProps {
  open: boolean;
  onClose: () => void;
  t: (section: string, key: string, vars?: Record<string, string | number>) => string;
}

type PolicyKind = "privacy" | "terms";

const policySections: Record<PolicyKind, { section: string; key: string; bodyKey: string; labelKey: string }> = {
  privacy: {
    section: "policy",
    key: "privacyTitle",
    bodyKey: "privacyBody",
    labelKey: "privacyLink",
  },
  terms: {
    section: "policy",
    key: "termsTitle",
    bodyKey: "termsBody",
    labelKey: "termsLink",
  },
};

const tabs: Array<{ id: PolicyKind; labelKey: string }> = [
  { id: "privacy", labelKey: "privacyLink" },
  { id: "terms", labelKey: "termsLink" },
];

export default function PolicyDialog({ open, onClose, t }: PolicyDialogProps) {
  const [kind, setKind] = useState<PolicyKind>("privacy");

  const current = policySections[kind];

  return (
    <section
      className={`policy-dialog${open ? " is-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t(current.section, current.key)}
    >
      <div className="policy-dialog-backdrop" onClick={onClose} />
      <div className="policy-dialog-panel">
        <button type="button" className="policy-dialog-close" onClick={onClose} aria-label={t("common", "close")}>
          ×
        </button>
        <div className="policy-dialog-header">
          <h2>{t(current.section, current.key)}</h2>
          <div className="policy-tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`policy-tab${kind === tab.id ? " is-current" : ""}`}
                onClick={() => setKind(tab.id)}
              >
                {t(current.section, tab.labelKey)}
              </button>
            ))}
          </div>
        </div>
        <div className="policy-dialog-body" dangerouslySetInnerHTML={{ __html: t(current.section, current.bodyKey) }} />
        <div className="policy-dialog-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>
            {t("common", "close")}
          </button>
        </div>
      </div>
    </section>
  );
}
