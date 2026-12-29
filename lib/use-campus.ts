"use client";
import { useEffect, useSyncExternalStore } from "react";
import { CAMPUS_STORAGE_KEY, resolveCampus, isCampus, type Campus } from "@/lib/campus";

const eventName = "deerwood-campus-change";
function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("storage", listener);
  };
}
function snapshot() {
  let saved = null;
  try { saved = window.localStorage.getItem(CAMPUS_STORAGE_KEY); } catch { /* Storage is optional. */ }
  return resolveCampus(window.location.search, saved);
}
export function useCampus() {
  const campus = useSyncExternalStore(subscribe, snapshot, () => "deerwood" as Campus);
  useEffect(() => {
    // During hydration campus initially has the server default. Persist only an
    // explicit URL here; otherwise that default would overwrite a saved choice.
    const requested = new URLSearchParams(window.location.search).get("campus");
    if (isCampus(requested)) {
      try { window.localStorage.setItem(CAMPUS_STORAGE_KEY, requested); } catch { /* URL selection still works. */ }
    }
  }, [campus]);
  function selectCampus(next: Campus) {
    const url = new URL(window.location.href);
    url.searchParams.set("campus", next);
    window.history.replaceState(window.history.state, "", url);
    try { window.localStorage.setItem(CAMPUS_STORAGE_KEY, next); } catch { /* Storage is optional. */ }
    window.dispatchEvent(new Event(eventName));
  }
  return [campus, selectCampus] as const;
}
