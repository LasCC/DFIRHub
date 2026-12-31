import { useEffect, useState } from "react";

import {
  readLibraryState,
  subscribeLibrary,
} from "@/components/reference/library";

type Library = ReturnType<typeof readLibraryState>;

export function useLibraryState(initial?: Library) {
  const [library, setLibrary] = useState<Library>(
    initial ?? { bookmarks: [], recent: [], view: null }
  );
  useEffect(() => {
    const update = () => setLibrary(readLibraryState());
    update();
    const unsubscribe = subscribeLibrary(update);
    document.addEventListener("astro:page-load", update);
    return () => {
      unsubscribe();
      document.removeEventListener("astro:page-load", update);
    };
  }, []);
  return library;
}
