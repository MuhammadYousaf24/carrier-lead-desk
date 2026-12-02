import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CrmDashboard from "@/components/crm-dashboard";
import PendingAccess from "@/components/pending-access";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();

  if (!userData.user) redirect("/login");

  const { data: rep, error } = await supabase
    .from("reps")
    .select("id, full_name, email, role, active")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (error) {
    return <main className="center-screen"><section className="login-card"><h1>Could not load your account</h1><p>{error.message}</p></section></main>;
  }

  if (!rep || !rep.active) {
    return <PendingAccess name={rep?.full_name ?? userData.user.email ?? "there"} />;
  }

  return <CrmDashboard me={rep} />;
}
