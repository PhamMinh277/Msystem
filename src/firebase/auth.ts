import { FirebaseError } from "firebase/app";
import {
  GoogleAuthProvider,
  OAuthProvider,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { firebaseApp } from "./client";

export type { User };

const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null;

export type AuthProviderName = "google" | "apple" | "microsoft";

export function subscribeToAuth(onChange: (user: User | null) => void, onError: (message: string) => void): () => void {
  if (!firebaseAuth) {
    onChange(null);
    return () => undefined;
  }
  void getRedirectResult(firebaseAuth).catch((error: unknown) => onError(describeAuthError(error)));
  return onAuthStateChanged(firebaseAuth, onChange, (error) => onError(describeAuthError(error)));
}

export async function signIn(providerName: AuthProviderName): Promise<void> {
  if (!firebaseAuth) throw new Error("Hãy cấu hình Firebase trong tệp .env.local trước khi đăng nhập.");
  firebaseAuth.languageCode = "vi";
  const provider = providerName === "google"
    ? new GoogleAuthProvider()
    : new OAuthProvider(providerName === "apple" ? "apple.com" : "microsoft.com");

  if (window.matchMedia("(pointer: coarse)").matches) {
    await signInWithRedirect(firebaseAuth, provider);
  } else {
    await signInWithPopup(firebaseAuth, provider);
  }
}

export async function logOut(): Promise<void> {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}

export function describeAuthError(error: unknown): string {
  if (!(error instanceof FirebaseError)) return "Không thể hoàn tất đăng nhập. Vui lòng thử lại.";
  const messages: Record<string, string> = {
    "auth/account-exists-with-different-credential": "Email này đã được dùng với một phương thức đăng nhập khác.",
    "auth/cancelled-popup-request": "Yêu cầu đăng nhập trước đã bị thay thế.",
    "auth/popup-closed-by-user": "Cửa sổ đăng nhập đã được đóng trước khi hoàn tất.",
    "auth/unauthorized-domain": "Tên miền hiện tại chưa được cho phép trong cấu hình Firebase Auth.",
    "auth/operation-not-allowed": "Nhà cung cấp này chưa được bật trong Firebase Console.",
    "auth/network-request-failed": "Không có kết nối mạng. Dữ liệu trên thiết bị vẫn được giữ nguyên.",
  };
  return messages[error.code] ?? "Firebase từ chối đăng nhập. Hãy kiểm tra cấu hình nhà cung cấp trong Firebase Console.";
}

export function getUserLabel(user: User): string {
  return user.displayName?.trim() || user.email || "Tài khoản MSystem";
}
