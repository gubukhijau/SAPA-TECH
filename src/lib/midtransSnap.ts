export interface MidtransPublicConfig {
  enabled: boolean;
  configuredEnabled: boolean;
  isProduction: boolean;
  merchantId: string;
  clientKey: string;
  serverKeyConfigured: boolean;
  serverKeyMode?: string;
  keyIssue?: string | null;
  keyIssueMessage?: string | null;
  snapScriptUrl: string;
  source: 'env' | 'settings' | 'none';
}

export interface MidtransSnapInstance {
  pay: (
    token: string,
    callbacks?: {
      onSuccess?: (result: unknown) => void;
      onPending?: (result: unknown) => void;
      onError?: (result: unknown) => void;
      onClose?: () => void;
    },
  ) => void;
}

declare global {
  interface Window {
    snap?: MidtransSnapInstance;
  }
}

export function isSafeMidtransUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'app.midtrans.com' || parsed.hostname === 'app.sandbox.midtrans.com')
    );
  } catch {
    return false;
  }
}

export function loadSnapScript(scriptUrl: string, clientKey: string): Promise<boolean> {
  return new Promise((resolve) => {
    const existing = document.getElementById('midtrans-snap-script') as HTMLScriptElement | null;
    if (
      existing &&
      existing.src === scriptUrl &&
      existing.getAttribute('data-client-key') === clientKey &&
      window.snap
    ) {
      resolve(true);
      return;
    }
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.id = 'midtrans-snap-script';
    script.src = scriptUrl;
    script.setAttribute('data-client-key', clientKey);
    script.async = true;
    script.onload = () => resolve(Boolean(window.snap));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}
