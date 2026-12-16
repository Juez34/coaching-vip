"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

// Drafts are scoped to the signed-in user and the form. Nothing is sent to the server.
export function useLocalDraft({ scope, enabled, persist = true, value, restore }) {
  const [ready, setReady] = useState(null);
  const keyRef = useRef(null);
  const suppressed = useRef(false);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  const serialized = JSON.stringify(value);

  useEffect(() => {
    let active = true;
    suppressed.current = false;
    keyRef.current = null;
    setReady(null);
    if (!enabled || !scope) return () => { active = false; };

    async function initialize() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active || suppressed.current || !session?.user?.id) return;
        const key = "coaching-vip:draft:v1:" + session.user.id + ":" + scope;
        keyRef.current = key;
        const saved = window.localStorage.getItem(key);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed && typeof parsed === "object") restoreRef.current(parsed);
          } catch (error) {
            console.warn("Brouillon local illisible :", error);
          }
        }
        if (active && !suppressed.current) setReady({ scope, key });
      } catch (error) {
        console.warn("Brouillon local indisponible :", error);
      }
    }
    initialize();
    return () => { active = false; };
  }, [scope, enabled]);

  useLayoutEffect(() => {
    if (!enabled || !persist || !ready || ready.scope !== scope || suppressed.current) return;
    try {
      window.localStorage.setItem(ready.key, serialized);
    } catch (error) {
      console.warn("Impossible de conserver le brouillon local :", error);
    }
  }, [enabled, persist, ready, scope, serialized]);

  return useCallback(() => {
    suppressed.current = true;
    if (keyRef.current) {
      try { window.localStorage.removeItem(keyRef.current); }
      catch (error) { console.warn("Impossible de supprimer le brouillon local :", error); }
    }
  }, []);
}
