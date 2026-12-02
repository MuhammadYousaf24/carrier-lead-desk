"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function Callback() {
  const router = useRouter();
  const params = useSearchParams();
  const [message, setMessage] = useState("Signing you in…");

  useEffect(() => {
    const supabase = createClient();
    const next = params.get("next") === "/dashboard" ? "/dashboard" : "/set-password";
    (async () => {
      try {
        const code = params.get("code");
        const tokenHash = params.get("token_hash");
        const type = params.get("type");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (tokenHash && type) {
          const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as any });
          if (error) throw error;
        }
        // Hash-based tokens (#access_token=...) are picked up automatically by the client.
        const { data } = await supabase.auth.getSession();
        if (!data.session) throw new Error("This link is invalid or has expired. Ask your administrator to send a new invitation.");
        router.replace(next);
        router.refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Sign-in link failed.");
      }
    })();
  }, [params, router]);

  return <main className="login-screen"><section className="login-card"><h1>Carrier Lead Desk</h1><p className="muted">{message}</p></section></main>;
}

export default function AuthCallbackPage() {
  return <Suspense fallback={null}><Callback /></Suspense>;
}
