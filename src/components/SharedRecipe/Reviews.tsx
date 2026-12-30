import { useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { signIn, useSession } from "next-auth/react";

import {
  postShared,
  type Review,
  reviewsQueryOptions,
  type SharedRecipe,
  useRateShared,
} from "src/clientToServer/fetch/community";
import { countOf } from "src/utils/countOf";
import { formatDate } from "src/utils/formatDate";
import { toast } from "src/utils/toast";
import styles from "./Reviews.module.css";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { StarPicker, Stars } from "../Rating";

const Summary = ({
  stars: { average, count },
  spread,
}: {
  stars: NonNullable<SharedRecipe["stars"]>;
  spread?: number[];
}) => (
  <div className={styles.summary}>
    <div className={styles.average}>
      <span className={styles.figure}>{average.toFixed(1)}</span>
      <Stars value={average} size={16} />
      <span className={styles.quiet}>{countOf(count, "rating")}</span>
    </div>
    <div className={styles.spread} aria-hidden="true">
      {[5, 4, 3, 2, 1].map((stars) => (
        <div key={stars} className={styles.level}>
          {stars}
          <span className={styles.track}>
            <span
              style={{
                width: `${((spread?.[stars - 1] ?? 0) / Math.max(1, count)) * 100}%`,
              }}
            />
          </span>
        </div>
      ))}
    </div>
  </div>
);

const ReviewItem = ({
  name,
  at,
  stars,
  text,
  children,
}: Pick<Review, "name" | "stars" | "text"> & {
  at?: string;
  children?: React.ReactNode;
}) => (
  <li className={styles.review}>
    <div className={styles.reviewer}>
      <Avatar name={name} size="sm" />
      <div className={styles.who}>
        <span className={styles.name}>{name}</span>
        <span className={styles.details}>
          {at && formatDate(at)}
          {children}
        </span>
      </div>
      <Stars value={stars} size={14} />
    </div>
    <p className={styles.words}>{text}</p>
  </li>
);

/** Stars are saved as they are chosen; words are when posted. */
const Composer = ({
  recipe,
  onDone,
}: {
  recipe: SharedRecipe;
  onDone: () => void;
}) => {
  const rate = useRateShared();
  const [text, setText] = useState(recipe.myReview ?? "");
  const [isPosting, setIsPosting] = useState(false);
  const [needsStars, setNeedsStars] = useState(false);
  const { myStars } = recipe;
  const post = async (): Promise<void> => {
    if (!myStars) {
      setNeedsStars(true);
      return;
    }
    setIsPosting(true);
    if (await rate(recipe._id, myStars, text.trim())) {
      onDone();
    }
    setIsPosting(false);
  };
  return (
    <div className={styles.composer}>
      <span className={styles.ask}>
        {myStars ? "Your review" : "Write a review"}
      </span>
      <StarPicker
        label="Your rating"
        value={myStars}
        onChange={(stars) => void rate(recipe._id, stars)}
      />
      <form
        className={styles.write}
        onSubmit={(event) => {
          event.preventDefault();
          void post();
        }}
      >
        <textarea
          className={styles.input}
          aria-label="Your review"
          placeholder="How did it turn out? Any tips?"
          maxLength={1000}
          rows={3}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {needsStars && !myStars && (
          <p className={styles.missing} role="alert">
            Choose a star rating first.
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          shape="pill"
          isLoading={isPosting}
          disabled={text.trim() === (recipe.myReview ?? "")}
        >
          Post
        </Button>
      </form>
    </div>
  );
};

/** What cooks who made it say, and the viewer's own say. */
export const Reviews = ({ recipe }: { recipe: SharedRecipe }) => {
  const { _id: id, isOwn, stars, myStars, myReview } = recipe;
  const { status } = useSession();
  const isSignedIn = status === "authenticated";
  const canReview = isSignedIn && !isOwn;
  const queryClient = useQueryClient();
  const rate = useRateShared();
  const [isEditing, setIsEditing] = useState(false);
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      ...reviewsQueryOptions(id),
      enabled: Boolean(stars),
    });
  const reviews = stars
    ? (data?.pages.flatMap((page) => page.reviews) ?? [])
    : [];

  const report = async (review: string): Promise<void> => {
    try {
      await postShared(id, { action: "reportReview", review });
      toast.success("Thanks. You won't see it again.");
      void queryClient.invalidateQueries({
        queryKey: reviewsQueryOptions(id).queryKey,
      });
    } catch {
      toast.error("Couldn't report that review. Try again.");
    }
  };

  return (
    <section id="reviews" className={styles.reviews} aria-label="Reviews">
      <h2 className={styles.heading}>Reviews</h2>
      <div className={styles.columns}>
        <div className={styles.side}>
          {stars && <Summary stars={stars} spread={data?.pages[0].spread} />}
          {canReview && (isEditing || !myReview) && (
            <Composer recipe={recipe} onDone={() => setIsEditing(false)} />
          )}
          {status === "unauthenticated" && (
            <Button
              variant="secondary"
              shape="pill"
              className={styles.signIn}
              onClick={() =>
                void signIn("google", { callbackUrl: `/community/${id}` })
              }
            >
              Sign in to review
            </Button>
          )}
        </div>
        <div>
          <ul className={styles.list}>
            {myReview && myStars && !isEditing && (
              <ReviewItem name="You" stars={myStars} text={myReview}>
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => setIsEditing(true)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => void rate(id, 0)}
                >
                  Delete
                </button>
              </ReviewItem>
            )}
            {reviews.map((review) => (
              <ReviewItem key={review.id} {...review}>
                {canReview && (
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => void report(review.id)}
                  >
                    Report
                  </button>
                )}
              </ReviewItem>
            ))}
          </ul>
          {reviews.length === 0 && !myReview && (!stars || data) && (
            <p className={styles.none}>
              {stars
                ? "No written reviews yet."
                : isOwn
                  ? "No reviews yet. Other cooks can leave them here."
                  : "Be the first to say how it turned out."}
            </p>
          )}
          {hasNextPage && (
            <Button
              variant="secondary"
              shape="pill"
              className={styles.more}
              isLoading={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              Show more
            </Button>
          )}
        </div>
      </div>
    </section>
  );
};
