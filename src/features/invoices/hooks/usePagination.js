import { useCallback, useMemo, useState } from "react";

export default function usePagination(items, pageSize = 10) {
  // Associate the current page with the exact data set it belongs to.
  // When filters/data change, derive page 1 immediately instead of syncing
  // state from an effect.
  const [pageState, setPageState] = useState(() => ({
    items,
    page: 1,
  }));

  const page = pageState.items === items ? pageState.page : 1;

  const setPage = useCallback((nextPage) => {
    setPageState((current) => {
      const currentPage = current.items === items ? current.page : 1;
      const resolvedPage = typeof nextPage === "function"
        ? nextPage(currentPage)
        : nextPage;

      return {
        items,
        page: Math.max(1, Number(resolvedPage) || 1),
      };
    });
  }, [items]);

  const totalPages = Math.max(
    1,
    Math.ceil(items.length / pageSize)
  );

  const safePage = Math.min(page, totalPages);

  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  return {
    page: safePage,
    setPage,
    totalPages,
    paginated,
  };
}
