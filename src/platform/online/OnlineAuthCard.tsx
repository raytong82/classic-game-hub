import { useState } from 'react';
import type { User } from 'firebase/auth';
import { ExternalLink, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import type { Language } from '../types';
import {
  getStandaloneAuthUrl,
  isEmbeddedContext,
  signInWithGoogle,
  signOutUser,
} from './firebaseClient';

interface OnlineAuthCardProps {
  language: Language;
  user: User | null;
  authLoading: boolean;
  compact?: boolean;
}

export function OnlineAuthCard({
  language,
  user,
  authLoading,
  compact = false,
}: OnlineAuthCardProps) {
  const zh = language === 'zhTW';
  const [signingIn, setSigningIn] = useState(false);
  const [showBrowserFallback, setShowBrowserFallback] = useState<boolean>(() => isEmbeddedContext());
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const standaloneUrl = getStandaloneAuthUrl();

  const handleSignIn = async () => {
    setSigningIn(true);
    setErrorCode(null);
    const res = await signInWithGoogle();
    if (!res.redirecting) {
      setSigningIn(false);
      if (res.needsExternalBrowser) setShowBrowserFallback(true);
      if (res.errorCode) setErrorCode(res.errorCode);
    }
  };

  if (authLoading) {
    return (
      <div className="rounded-2xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-center text-xs font-bold text-sky-700">
        {zh ? '連線驗證狀態檢查中…' : 'Checking sign-in status…'}
      </div>
    );
  }

  if (user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 font-black text-white">
            {(user.displayName ?? 'P').slice(0, 1).toUpperCase()}
          </span>
          <div>
            <div className="font-extrabold text-emerald-950">{user.displayName || (zh ? '已登入玩家' : 'Signed-in Player')}</div>
            <div className="text-[11px] font-semibold text-emerald-700">
              {zh ? '線上對戰已就緒（Firebase Spark 免費方案）' : 'Online 2P Ready (Firebase Spark Free)'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            void signOutUser();
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          {zh ? '登出' : 'Sign Out'}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center gap-3 rounded-2xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50 text-center shadow-sm ${
        compact ? 'p-4' : 'p-6'
      }`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-md">
        <ShieldCheck className="h-6 w-6" />
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="text-base font-black text-slate-900">
          {zh ? '登入 Google 開始線上雙人對戰' : 'Sign in with Google for Online 2P'}
        </h3>
        <p className="text-xs leading-relaxed text-slate-600">
          {zh
            ? '所有 12 款單機／離線遊戲皆免登入；只有建立或加入「線上雙人房間」時需要 Google 登入以確保房號與勝負紀錄安全（不讀取／公開你的 Email）。'
            : 'All 12 offline games require no sign-in. Google Sign-In is only used when creating or joining an online 2P room (your email is never shared or stored).'}
        </p>
      </div>

      <button
        type="button"
        disabled={signingIn}
        onClick={() => {
          void handleSignIn();
        }}
        className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:bg-sky-400 disabled:opacity-50"
      >
        <LogIn className="h-4 w-4" />
        {signingIn ? (zh ? '登入中…' : 'Signing in…') : zh ? '使用 Google 帳號登入' : 'Sign in with Google'}
      </button>

      {showBrowserFallback ? (
        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-900">
          <span>
            {errorCode === 'auth/unauthorized-domain'
              ? zh
                ? '目前網址尚未加入 Firebase 授權網域，請改用 localhost 或正式 Vercel 網址登入。'
                : 'This domain is not yet authorized in Firebase Auth. Use localhost or the deployed Vercel URL.'
              : zh
                ? '若內嵌預覽視窗阻擋了 Google 登入彈窗，請點擊下方於外部瀏覽器開啟。'
                : 'If the embedded preview blocks the Google Sign-In popup, open this page in a browser tab.'}
          </span>
          <a
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-extrabold text-sky-700 underline hover:text-sky-800"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {zh ? '在瀏覽器開啟以登入' : 'Open in Browser to Sign In'}
          </a>
        </div>
      ) : null}
    </div>
  );
}
