import { CaretLeftIcon } from "@phosphor-icons/react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import {
  communityQueryOptions,
  cookQueryOptions,
  useAddShared,
} from "src/clientToServer/fetch/community";
import { countOf } from "src/utils/countOf";
import { HttpError } from "src/utils/fetchJson";

import { Unauthorized } from "../../components";
import { Avatar } from "../../components/Avatar";
import { Button } from "../../components/Button";
import { FollowButton } from "../../components/Community/FollowButton";
import { RemoveCookbook } from "../../components/Community/RemoveCookbook";
import { ErrorScreen } from "../../components/FallbackScreens";
import { PageTitle } from "../../components/Typography";
import { VirtualizedRecipeList } from "../../components/VirtualizedRecipeList/VirtualizedRecipeList";
import styles from "../../styles/Community.module.css";

/** A cook, and everything they have published, newest first. */
export default function CookPage() {
  const router = useRouter();
  const { status } = useSession();
  const id = typeof router.query.id === "string" ? router.query.id : "";
  const isReady = status === "authenticated" && id !== "";
  const { data: cook, error: cookError } = useQuery({
    ...cookQueryOptions(id),
    enabled: isReady,
  });
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      ...communityQueryOptions({ cook: id, sort: "new" }),
      enabled: isReady,
    });
  const addShared = useAddShared();

  if (status === "unauthenticated") {
    return <Unauthorized />;
  }
  if (!cook && cookError) {
    return cookError instanceof HttpError && cookError.status < 500 ? (
      <ErrorScreen
        title="This cook isn't here"
        message="They may have unpublished their recipes."
      />
    ) : (
      <ErrorScreen />
    );
  }
  // The page already says whose they are, so the cards say when.
  const recipes = (data?.pages.flatMap((page) => page.recipes) ?? []).map(
    (recipe) => ({ ...recipe, creatorName: undefined }),
  );

  return (
    <div className={styles.page}>
      <Head>
        <title>{cook ? `${cook.name} · Book Cook` : "Book Cook"}</title>
      </Head>
      <div className={styles.cook}>
        <Link
          href="/community"
          className={styles.back}
          aria-label="Back to Community"
        >
          <CaretLeftIcon size={20} />
        </Link>
        {cook && (
          <>
            <Avatar name={cook.name} size="lg" />
            <div className={styles.cookAbout}>
              <PageTitle as="h1" className={styles.title}>
                {cook.name}
              </PageTitle>
              <div className={styles.cookCounts}>
                {countOf(cook.recipes, "recipe")} ·{" "}
                {countOf(cook.followers, "follower")}
              </div>
            </div>
            {!cook.isYou && (
              <FollowButton cook={cook.id} isFollowing={cook.isFollowing} />
            )}
            {cook.canRemove && <RemoveCookbook id={cook.id} name={cook.name} />}
          </>
        )}
      </div>
      <VirtualizedRecipeList
        shared
        onAdd={({ _id }) => void addShared(_id)}
        recipes={recipes}
        totalCount={recipes.length}
        currentPage={1}
        pageSize={Math.max(1, recipes.length)}
        isLoading={!data && !error}
        error={data ? null : error}
        onPageChange={() => undefined}
        onPageSizeChange={() => undefined}
        emptyStateMessage="Nothing published yet"
        emptyStateHint={
          cook?.isYou ? "Publish a recipe and it'll be here." : undefined
        }
      />
      {hasNextPage && (
        <Button
          variant="secondary"
          className={styles.more}
          isLoading={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          Show more
        </Button>
      )}
    </div>
  );
}
