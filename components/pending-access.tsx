 "use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function PendingAccess({ name }: { name: string }) {
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="center-screen">
      <section className="login-card">
        <div className="brand-mark">CL</div>
        <p className="eyebrow">ACCOUNT ACCESS</p>
        <h1>Access not available yet</h1>
        <p className="muted">Your account ({name}) is not currently an active member of this CRM. Ask an administrator to add or reactivate your account.</p>
        <button className="button secondary full" onClick={signOut}>Sign out</button>
      </section>
    </main>
  );
}
