"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type PublicLang = "vi" | "en";

const STORAGE_KEY = "gn_public_lang";

interface PublicLangContextValue {
  lang: PublicLang;
  setLang: (next: PublicLang) => void;
  toggleLang: () => void;
}

const PublicLangContext = createContext<PublicLangContextValue | null>(null);

export const PublicLangProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<PublicLang>("vi");

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const queryLang = urlParams.get("lang");
      if (queryLang === "en" || queryLang === "vi") {
        setLangState(queryLang);
        window.localStorage.setItem(STORAGE_KEY, queryLang);
        return;
      }

      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "vi") {
        setLangState(saved);
      }
    } catch {
      // Ignore storage access errors in private contexts
    }
  }, []);

  const setLang = useCallback((next: PublicLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "vi" ? "en" : "vi");
  }, [lang, setLang]);

  return (
    <PublicLangContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </PublicLangContext.Provider>
  );
};

export function usePublicLang(): PublicLangContextValue {
  const ctx = useContext(PublicLangContext);
  if (!ctx) {
    return {
      lang: "vi",
      setLang: () => {},
      toggleLang: () => {},
    };
  }
  return ctx;
}
