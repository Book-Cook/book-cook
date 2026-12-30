import * as React from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { communityQueryOptions } from "src/clientToServer/fetch/community";

import { Unauthorized } from "../../components";
import { PageTitle } from "../../components/Typography";
import { VirtualizedRecipeList } from "../../components/VirtualizedRecipeList/VirtualizedRecipeList";
import { useRecipeGridPageSize } from "../../hooks";
import styles from "../../styles/Community.module.css";

const urlOf = (category?: string, page = 1) => ({
  pathname: "/community",
  query: { ...(category && { category }), ...(page > 1 && { page }) },
});

/** Recipes cooks have shared, newest first, by kind. */
export default function Community() {
  const router = useRouter();
  const { status } = useSession();
  const category =
    typeof router.query.category === "string"
      ? router.query.category
      : undefined;
  const page = Math.max(1, Math.trunc(Number(router.query.page)) || 1);

  const listRef = React.useRef<HTMLDivElement>(null);
  const pageSize = useRecipeGridPageSize(listRef);
  const { data, error, isPlaceholderData } = useQuery({
    ...communityQueryOptions({
      category,
      offset: (page - 1) * (pageSize ?? 0),
      limit: pageSize ?? 1,
    }),
    enabled: status === "authenticated" && router.isReady && pageSize !== null,
    placeholderData: keepPreviousData,
  });

  // A page past the end, as after turning the phone or an old link.
  const lastPage = Math.max(
    1,
    Math.ceil((data?.totalCount ?? 0) / (pageSize ?? 1)),
  );
  const isPastEnd = Boolean(data) && !isPlaceholderData && page > lastPage;
  React.useEffect(() => {
    if (isPastEnd) {
      void router.replace(urlOf(category, lastPage), undefined, {
        shallow: true,
      });
    }
    // The router object changes with every route change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPastEnd, lastPage, category]);

  if (status === "unauthenticated") {
    return <Unauthorized />;
  }

  const categories = data?.categories ?? [];
  return (
    <div className={styles.page}>
      <PageTitle as="h1" className={styles.title}>
        Community
      </PageTitle>
      {(categories.length > 1 || category) && (
        <nav className={styles.categories} aria-label="Categories">
          {[undefined, ...categories].map((one) => (
            <Link
              key={one ?? ""}
              href={urlOf(one)}
              shallow
              scroll={false}
              className={styles.category}
              aria-current={one === category ? "page" : undefined}
            >
              {one ?? "All"}
            </Link>
          ))}
        </nav>
      )}
      <div ref={listRef}>
        <VirtualizedRecipeList
          shared
          recipes={data?.recipes ?? []}
          totalCount={data?.totalCount ?? 0}
          currentPage={page}
          pageSize={pageSize ?? 1}
          isLoading={!data && !error}
          error={data ? null : error}
          onPageChange={(next) =>
            void router.push(urlOf(category, next), undefined, {
              shallow: true,
            })
          }
          onPageSizeChange={() => undefined}
          emptyStateMessage={category ? "Nothing here yet" : "No recipes yet"}
          emptyStateHint="To add yours, open one of your recipes and choose Share."
        />
      </div>
    </div>
  );
}
