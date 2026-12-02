# Carrier Lead Desk — Next.js migration starter

This is the React + Next.js frontend migration for the existing Carrier Lead Desk. It connects to the existing Supabase project; it does not create a second backend.

## Included

- Next.js App Router with React and TypeScript
- Supabase cookie-based authentication using `@supabase/ssr`
- Leads list, search, filters, pagination and carrier detail drawer
- Lead stage, assignment, follow-up, rep-confirmed equipment and notes
- Calls, DNC, team management
- Admin-only manual Find Leads screen
- Jobs read-only screen until database write policies are added
- Responsive layout with restrained transitions

## Before running

1. Create a copy of this folder on your computer.
2. Rename `.env.example` to `.env.local`.
3. Keep the Supabase URL as shown. Replace the publishable key placeholder with the project's **publishable key** from Supabase Project Settings → API Keys.
4. Do not use a `service_role` or secret key in this file.
5. Open a terminal in this folder and run:

```bash
npm install
npm run dev
```

6. Open `http://localhost:3000`.
7. Sign in using an account already invited in Supabase Auth and added to the `reps` table.

## Important backend notes

- The carrier search button is manual. No daily or recurring search is created.
- The search form intentionally does not offer equipment filtering. The deployed FMCSA search function rejects exact equipment filtering because public census records do not reliably confirm equipment.
- The search request and worker Edge Functions now require an active admin account.
- The `lead_list` view now includes existing CRM-verified leads and carriers qualified by the FMCSA engine (active property authority + BI&PD insurance). The UI keeps the distinction visible: FMCSA qualification does not mean the phone/email has been independently verified.
- Jobs are read-only in this frontend because `carrier_jobs` currently has a SELECT policy but no INSERT or UPDATE policies. Do not work around that with a service-role key.
- DNC action adds the phone/email to `dnc_list` and marks the lead `do_not_contact=true`. The n8n email/call workflows still need a separate end-to-end DNC suppression test before activation.

## Build check

Run:

```bash
npm run build
```

The project is pinned to stable package versions at the time this starter was prepared. If installation reports a package registry or Node.js version issue, share the exact error text so it can be fixed without changing the backend.

## Not yet production-certified

A real FMCSA search has not been run. The Quo connection has only passed the signed-webhook test, not a live Quo account call. Jobs write policies and full DNC suppression across n8n still need verification.
