# FamilyApp — Architecture & Learning Guide

This is your **learning map** for the codebase. Every major system is described here with:
- **What it does** (plain English)
- **Where it lives** (files)
- **How to rebuild it** (steps)

Read alongside `README.md` (the Vite/Lovable boilerplate).

---

## 1. Stack

| Layer            | Tool                                        | Where                                              |
| ---------------- | ------------------------------------------- | -------------------------------------------------- |
| Framework        | React 18 + Vite 5 + TypeScript              | `vite.config.ts`, `src/main.tsx`                   |
| Routing          | react-router-dom v6                         | `src/App.tsx`                                      |
| UI               | shadcn/ui + Tailwind v3                     | `src/components/ui/*`, `tailwind.config.ts`        |
| Styling tokens   | CSS variables + Tailwind semantic classes   | `src/index.css`                                    |
| Data / Auth      | Lovable Cloud (Supabase)                    | `src/integrations/supabase/*` (auto-generated)     |
| State            | TanStack Query + React Context              | `src/hooks/useAuth.tsx`                            |
| Icons            | lucide-react                                | ad-hoc                                             |
| Animation        | Framer Motion + custom `@keyframes`         | `src/index.css`                                    |
| Tests            | Vitest + Playwright (shell-driven)          | `src/test/*`, `*.test.tsx`                         |

---

## 2. Auth & Roles (the security spine)

**What**: Email/password login. Every new user gets a `profiles` row and a default `user` role. Two hardcoded admin emails (`kambaleushi@gmail.com`, `softwaredevelopper01@gmail.com`) get the `admin` role automatically on first signup via a database trigger.

**Files**
- `src/hooks/useAuth.tsx` — session + roles context, `isAdmin` flag
- `src/components/ProtectedRoute.tsx` — route gate (`requireAdmin` prop)
- `src/pages/AuthPage.tsx` — signup/login form + admin OTP debug panel
- DB function `public.handle_new_user()` — trigger on `auth.users` insert
- DB function `public.has_role(uuid, app_role)` — SECURITY DEFINER; used in every RLS policy to avoid recursion

**How to rebuild it yourself**
1. Create `app_role` enum (`admin | moderator | user`) and `user_roles` table (never store role on `profiles` — that's a privilege-escalation vector).
2. Write `has_role()` as `SECURITY DEFINER` so RLS policies can call it without recursing.
3. Add a trigger on `auth.users` that seeds `profiles` + default role.
4. Wrap protected routes with `<ProtectedRoute requireAdmin>` in `App.tsx`.

---

## 3. Row Level Security cheat-sheet

Every `public` table follows this exact 4-step recipe in one migration:

```sql
CREATE TABLE public.foo (...);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.foo TO authenticated;
GRANT ALL ON public.foo TO service_role;
ALTER TABLE public.foo ENABLE ROW LEVEL SECURITY;
CREATE POLICY "..." ON public.foo FOR SELECT USING (auth.uid() = user_id);
```

If you skip GRANTs, PostgREST returns a permission error even with correct RLS.

---

## 4. Error Handling

**What**: Any thrown React error in `/dashboard` or `/admin` is caught by an `ErrorBoundary` — the user sees a friendly "Try again" card instead of a white screen.

**Files**
- `src/components/ErrorBoundary.tsx` — class component with `scope` prop
- `src/App.tsx` — wraps `<AppLayout>` and `<AdminLayout>`

**How to rebuild**: standard React class boundary using `getDerivedStateFromError` + `componentDidCatch`.

---

## 5. Media Monetization Engine (Phase B)

**What**: Creators upload videos → viewers watch → each view credits the creator at `monetization_config.base_rate_per_view` → creators request payouts.

**Files**
- `src/components/VideoPlayer.tsx` — tap-to-play, signed URL loader, IntersectionObserver
- `src/components/CreatorUploadDialog.tsx` — Zod-validated upload
- `src/components/CreatorWallet.tsx` — earnings dashboard
- `src/components/PayoutRequestDialog.tsx` — withdrawal form
- `src/pages/VideoVaultPage.tsx` — public feed + "My uploads"
- `src/pages/admin/AdminVideos.tsx` — moderation
- Tables: `creator_videos`, `video_views`, `creator_earnings`, `monetization_config`, `withdrawal_requests`
- Trigger: `credit_video_view()` on `video_views` insert
- Buckets: `creator-videos` (private), `video-thumbnails` (private)

**Fraud guard**: unique index on `video_views(video_id, viewer_id, day)` — one paid view per user per video per day.

---

## 6. Admin Panel

**What**: Overview, users, events, transactions, withdrawals, videos, content, payments, analytics, refunds, audit log.

**Files**
- `src/components/AdminLayout.tsx` — sidebar shell
- `src/pages/admin/*` — one file per section
- `src/components/admin/SavedViews.tsx` — reusable filter presets (Private / Team / Public tiers)
- `src/pages/admin/AdminAuditLog.tsx` — infinite-scroll table with CSV export, URL-synced filters, JSON slide-over

---

## 7. Responsive shell

- **Desktop**: collapsible sidebar in `AppLayout.tsx` / `AdminLayout.tsx`
- **Mobile**: `MobileBottomNav.tsx` (Samsung-style bottom bar) — added to `AppLayout` main area with `pb-24` safe-area padding
- **Viewport**: `viewport-fit=cover` in `index.html` for notched phones

---

## 8. PWA / SEO

- `public/manifest.webmanifest` — installable web-app manifest
- `index.html` — real title, description, `theme-color`, apple-touch-icon, og tags

Hosting adds the social-preview `og:image` automatically at publish time.

---

## 9. Backgrounds & advanced CSS utilities

Defined in `src/index.css`:
- `.bg-aurora-warm` — drifting heritage gradient (dashboard)
- `.bg-aurora-gold` — dark gold aurora (admin)
- `.bg-blobs` — floating organic shapes
- `.bg-grid-soft` — 32px overlay grid
- `.tilt-3d` — hover tilt for cards
- keyframes: `aurora-drift`, `blob-orbit`, `hue-shift`

---

## 10. How the pieces connect

```text
                ┌─────────────────┐
                │   AuthProvider  │  (session + roles context)
                └────────┬────────┘
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
 ProtectedRoute   ProtectedRoute    Public routes
  (any user)     (requireAdmin)      (/, /auth)
        │                │
        ▼                ▼
   AppLayout        AdminLayout
   + ErrorBoundary  + ErrorBoundary
        │                │
        ▼                ▼
   Dashboard pages  Admin pages
   + MobileBottomNav
```

---

## 11. Running locally

```bash
npm install
npm run dev            # http://localhost:8080
bunx vitest run        # unit tests
```

Env vars come from Lovable Cloud automatically — see `.env` (`VITE_SUPABASE_*`). Never blank them; they're public keys protected by RLS.

---

## 12. Where to look when things break

| Symptom                             | First place to check                                          |
| ----------------------------------- | ------------------------------------------------------------- |
| Blank published app                 | `.env` VITE_SUPABASE_* present?                              |
| "permission denied for table X"     | Missing `GRANT` in the migration that created X               |
| "infinite recursion in policy"      | Policy queries its own table — use `has_role()` instead       |
| Admin buttons not showing           | `useAuth().isAdmin` false — check `user_roles` row exists     |
| Video won't play                    | Bucket is private → check signed URL in `VideoPlayer.tsx`     |
| White screen on one page            | Should be caught by ErrorBoundary now — check browser console |
