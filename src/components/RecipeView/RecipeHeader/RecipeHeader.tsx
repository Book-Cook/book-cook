import { useLayoutEffect, useRef, useState } from "react";
import {
  CalendarBlankIcon,
  CalendarPlusIcon,
  ChartBarIcon,
  CookingPotIcon,
  LinkIcon,
  TagIcon,
} from "@phosphor-icons/react";

import { RecipeCoverUpload } from "./RecipeCoverUpload";
import { RecipeEmoji } from "./RecipeEmoji";
import styles from "./RecipeHeader.module.css";
import type { RecipeHeaderProps } from "./RecipeHeader.types";
import { RecipePropertyRow } from "./RecipePropertyRow";
import { RecipeStats } from "./RecipeStats";
import { RecipeTags } from "./RecipeTags";

import { formatDate } from "../../../utils/formatDate";
import { Button } from "../../Button";

const hostnameOf = (url?: string) => {
  if (!url) {
    return null;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

export const RecipeHeader = ({
  recipe,
  recipeId,
  onTitleChange,
  onTitleSubmit,
  onEmojiChange,
  onTagsChange,
  onCook,
  onPlan,
}: RecipeHeaderProps) => {
  const [emoji, setEmoji] = useState(recipe.emoji || "🍲");
  const [tags, setTags] = useState(recipe.tags ?? []);
  // The emoji is the fallback for a missing or unloadable photo.
  const [photoShown, setPhotoShown] = useState(Boolean(recipe.imageURL));
  const titleRef = useRef<HTMLHeadingElement>(null);
  const sourceHost = hostnameOf(recipe.sourceUrl);
  const hasStats = (recipe.viewCount ?? 0) > 0 || (recipe.savedCount ?? 0) > 0;

  // The title is uncontrolled: it is seeded once, then the DOM owns it so
  // re-renders never move the caret. Seeded before the first paint, or the
  // placeholder flashes. A new recipe starts with it focused.
  useLayoutEffect(() => {
    const title = titleRef.current;
    if (!title) {
      return;
    }
    title.textContent = recipe.title;
    if (!recipe.title) {
      title.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <header className={styles.header}>
      {recipeId && (
        <RecipeCoverUpload
          recipeId={recipeId}
          imageURL={recipe.imageURL}
          onPhotoShownChange={setPhotoShown}
        />
      )}
      <div className={styles.main}>
        {!(recipeId && photoShown) && (
          <RecipeEmoji
            emoji={emoji}
            getTitle={() => titleRef.current?.textContent ?? ""}
            onEmojiChange={(next) => {
              setEmoji(next);
              onEmojiChange(next);
            }}
          />
        )}
        <h1
          ref={titleRef}
          className={styles.title}
          contentEditable="plaintext-only"
          suppressContentEditableWarning
          spellCheck
          aria-label="Recipe title"
          onInput={(event) =>
            onTitleChange(event.currentTarget.textContent ?? "")
          }
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onTitleSubmit();
            }
          }}
        />
        <div className={styles.properties}>
          <RecipePropertyRow icon={<TagIcon size={14} />} label="Tags">
            <RecipeTags
              tags={tags}
              editable
              onTagsChange={(next) => {
                setTags(next);
                onTagsChange(next);
              }}
            />
          </RecipePropertyRow>
          <RecipePropertyRow
            icon={<CalendarBlankIcon size={14} />}
            label="Created"
          >
            {formatDate(recipe.createdAt)}
          </RecipePropertyRow>
          {sourceHost && (
            <RecipePropertyRow icon={<LinkIcon size={14} />} label="Source">
              <a
                className={styles.sourceLink}
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {sourceHost}
              </a>
            </RecipePropertyRow>
          )}
          {hasStats && (
            <RecipePropertyRow icon={<ChartBarIcon size={14} />} label="Stats">
              <RecipeStats
                viewCount={recipe.viewCount}
                savedCount={recipe.savedCount}
              />
            </RecipePropertyRow>
          )}
          {(onCook ?? onPlan) && (
            <div className={styles.actions}>
              {onCook && (
                <Button
                  variant="secondary"
                  className={styles.action}
                  startIcon={<CookingPotIcon size={18} />}
                  onClick={onCook}
                >
                  Start cooking
                </Button>
              )}
              {onPlan && (
                <Button
                  variant="secondary"
                  className={styles.action}
                  startIcon={<CalendarPlusIcon size={18} />}
                  onClick={onPlan}
                >
                  Add to plan
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
