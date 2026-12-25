import { useCallback, useEffect, useState } from "react";
import {
  signIn,
  logOut,
  subscribeToAuth,
  getUserLabel,
  type User,
} from "../firebase/auth";

interface AccountPanelProps {
  open: boolean;
  onClose: () => void;
  t: (section: string, key: string, vars?: Record<string, string | number>) => string;
}

const providers: Array<{ id: "google" | "apple" | "microsoft"; labelKey: string; glyph: string }> = [
  { id: "google", labelKey: "account.providerGoogle", glyph: "G" },
  { id: "apple", labelKey: "account.providerApple", glyph: "A" },
  { id: "microsoft", labelKey: "account.providerMicrosoft", glyph: "M" },
];

export default function AccountPanel({ open, onClose, t }: AccountPanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState("");
  const [signingIn, setSigningIn] = useState<"google" | "apple" | "microsoft" | null>(null);

  useEffect(() => {
    if (!open) {
      setUser(null);
      setAuthError("");
      return;
    }
    const unsubscribe = subscribeToAuth(
      (u) => {
        setUser(u);
        setAuthError("");
      },
      (message) => setAuthError(message),
    );
    return () => unsubscribe();
  }, [open]);

  const handleSignIn = useCallback(async (id: "google" | "apple" | "microsoft") => {
    setAuthError("");
    setSigningIn(id);
    try {
      await signIn(id);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : t("account", "signInFailed"));
    } finally {
      setSigningIn(null);
    }
  }, [t]);

  const handleSignOut = useCallback(async () => {
    setAuthError("");
    try {
      await logOut();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : t("account", "signOutFailed"));
    }
  }, [t]);

  if (!open) return null;

  return (
    <section className="account-panel" role="dialog" aria-modal="true" aria-labelledby="account-heading">
      <button
        type="button"
        className="account-panel-close"
        onClick={onClose}
        aria-label={t("common", "close")}
      >
        ×
      </button>
      <div className="account-panel-body">
        <div className="account-panel-heading">
          <h2 id="account-heading">{t("account", "heading")}</h2>
        </div>

        {authError && (
          <div className="account-error" role="alert">{authError}</div>
        )}

        {user ? (
          <>
            <div className="account-user">
              <span className="account-avatar" aria-hidden="true">
                {user.displayName?.[0]?.toUpperCase() ?? (user.email?.[0]?.toUpperCase() ?? "?")}
              </span>
              <div className="account-user-copy">
                <strong>{getUserLabel(user)}</strong>
                <span>{user.email ?? t("account", "noEmail")}</span>
                {user.providerData?.[0]?.providerId && (
                  <span className="account-provider">{providerDisplayName(user.providerData[0].providerId)}</span>
                )}
              </div>
            </div>
            <div className="account-actions">
              <button className="button button-secondary" type="button" onClick={handleSignOut}>
                <span aria-hidden="true">↗</span> {t("account", "signOut")}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="account-intro">{t("account", "intro")}</p>
            <div className="account-providers">
              {providers.map((provider) => (
                <button
                  key={provider.id}
                  type="button"
                  className={`account-provider-button${signingIn === provider.id ? " is-loading" : ""}`}
                  disabled={signingIn !== null}
                  onClick={() => handleSignIn(provider.id)}
                >
                  <span className="account-provider-glyph" aria-hidden="true">{provider.glyph}</span>
                  <span>{t("account", provider.labelKey)}</span>
                </button>
              ))}
            </div>
            <p className="account-note">{t("account", "note")}</p>
          </>
        )}

        <div className="account-divider"><span>{t("account", "or")}</span></div>

        <div className="account-policies">
          <button type="button" className="account-policy-link" onClick={onClose}>
            {t("account", "privacyPolicy")}
          </button>
          <button type="button" className="account-policy-link" onClick={onClose}>
            {t("account", "termsOfService")}
          </button>
        </div>

        <p className="account-footer-note">{t("account", "localNote")}</p>
      </div>
    </section>
  );
}

function providerDisplayName(providerId: string): string {
  if (providerId === "google.com") return "Google";
  if (providerId === "apple.com") return "Apple";
  if (providerId === "microsoft.com") return "Microsoft";
  return providerId;
}
