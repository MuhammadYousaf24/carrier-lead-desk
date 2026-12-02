"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function Callback() {
  const router = useRouter();
  const params = useSearchParams();
  const started = useRef(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("Signing you in…");

  useEffect(() => {
    if (started.current) return; // sign-in links are single-use: never run twice
    started.current = true;
    const supabase = createClient();
    const next = params.get("next") === "/dashboard" ? "/dashboard" : "/set-password";
    (async () => {
      let problem: unknown = null;
      try {
        const tokenHash = params.get("token_hash");
        const type = params.get("type");
        const code = params.get("code");
        if (tokenHash && type) {
          const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as any });
          if (error) problem = error;
        } else if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) problem = error;
        }
      } catch (error) {
        problem = error;
      }
      // Whatever happened above, if a valid session now exists the person is signed in.
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        router.replace(next);
        router.refresh();
        return;
      }
      console.error("sign-in link failed", problem);
      setFailed(true);
      setMessage("This sign-in link has expired or was already used. Go back and request a new one. Open it in the same browser if you can.");
    })();
  }, [params, router]);

  return (
    <main className="login-screen">
      <section className="login-card">
        <h1>Carrier Lead Desk</h1>
        <p className="muted">{message}</p>
        {failed && <p><a href="/login">Back to sign in</a></p>}
      </section>
    </main>
  );
}

export default function AuthCallbackPage() {
  return <Suspense fallback={null}><Callback /></Suspense>;
}
