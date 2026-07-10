import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

/** Session id survives one browser tab visit; used to derive unique visitors. */
const SESSION_KEY = "fa_session_id";
const getSessionId = () => {
  try {
    let s = sessionStorage.getItem(SESSION_KEY);
    if (!s) {
      s = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, s);
    }
    return s;
  } catch { return null; }
};

/** Log a page_view row on every route change. Guest hits are allowed by RLS. */
export const usePageTracking = () => {
  const loc = useLocation();
  useEffect(() => {
    const log = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        await (supabase as any).from("page_views").insert({
          path: loc.pathname + loc.search,
          referrer: document.referrer || null,
          user_agent: navigator.userAgent.slice(0, 500),
          viewer_id: user?.id ?? null,
          session_id: getSessionId(),
        });
      } catch { /* never break the app on analytics failures */ }
    };
    log();
  }, [loc.pathname, loc.search]);
};

const PageTracker = () => { usePageTracking(); return null; };
export default PageTracker;
