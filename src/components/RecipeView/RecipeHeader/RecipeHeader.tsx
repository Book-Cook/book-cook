import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import {
  CalendarBlankIcon,
  CalendarPlusIcon,
  ChartBarIcon,
  CookingPotIcon,
  LinkIcon,
  FolderIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import Link from "next/link";

import { RecipeCoverUpload } from "./RecipeCoverUpload";
import { RecipeEmoji } from "./RecipeEmoji";
import styles from "./RecipeHeader.module.css";
import type { RecipeHeaderProps } from "./RecipeHeader.types";
import { RecipePropertyRow } from "./RecipePropertyRow";
import { RecipeStats } from "./RecipeStats";
import { RecipeTags } from "./RecipeTags";

import { formatDate } from "../../../utils/formatDate";
import {
  asPicked,
  DEFAULT_EMOJI,
  dishEmoji,
  isDefaultEmoji,
} from "../../../utils/recipeEmoji";
import { Button } from "../../Button";

const isUntitled = (title: string): boolean =>
  /^(?:untitled(?: recipe)?)?$/i.test(title.trim());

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
  canFile = true,
  onCook,
  onPlan,
  onRecipePaste,
  ref,
}: RecipeHeaderProps) => {
  const [emoji, setEmoji] = useState(recipe.emoji || DEFAULT_EMOJI);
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

  const changeEmoji = (next: string): void => {
    setEmoji(next);
    onEmojiChange(next);
  };
  const shownEmoji = useRef(emoji);
  // Follows the title until the cook picks one.
  const isEmojiPicked = useRef(
    !isDefaultEmoji(emoji) && emoji !== dishEmoji(recipe.title),
  );
  const titleChanged = (next: string): void => {
    onTitleChange(next);
    const suited = dishEmoji(next) ?? DEFAULT_EMOJI;
    if (!isEmojiPicked.current && suited !== shownEmoji.current) {
      shownEmoji.current = suited;
      changeEmoji(suited);
    }
  };
  const changeTitle = (next: string): void => {
    if (titleRef.current) {
      titleRef.current.textContent = next;
    }
    titleChanged(next);
  };

  useImperativeHandle(ref, () => ({
    takeRecipeName: (name) => {
      const title = titleRef.current?.textContent?.trim() ?? "";
      const fillsTitle = isUntitled(title);
      if (fillsTitle) {
        changeTitle(name);
      }
      // The paste scrolls to its own text; show what it filled in up here.
      requestAnimationFrame(() =>
        titleRef.current?.scrollIntoView({ block: "center" }),
      );
      return {
        isTitle: fillsTitle || title.toLowerCase() === name.toLowerCase(),
        // Whatever the cook has changed since is theirs and stays.
        release: () => {
          if (fillsTitle && titleRef.current?.textContent === name) {
            changeTitle(title);
          }
        },
      };
    },
  }));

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
              isEmojiPicked.current = true;
              changeEmoji(asPicked(next));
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
            titleChanged(event.currentTarget.textContent ?? "")
          }
          onPaste={(event) => {
            const { clipboardData, currentTarget } = event;
            // Several lines are a recipe, not its title.
            if (
              isUntitled(currentTarget.textContent ?? "") &&
              clipboardData.getData("text/plain").trim().includes("\n") &&
              onRecipePaste(clipboardData)
            ) {
              event.preventDefault();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onTitleSubmit();
            }
          }}
        />
        <div className={styles.properties}>
          <RecipePropertyRow
            icon={<FolderIcon size={14} />}
            label="Collections"
          >
            <RecipeTags
              tags={tags}
              onTagsChange={
                canFile
                  ? (next) => {
                      setTags(next);
                      onTagsChange(next);
                    }
                  : undefined
              }
            />
          </RecipePropertyRow>
          <RecipePropertyRow
            icon={<CalendarBlankIcon size={14} />}
            label="Created"
          >
            {formatDate(recipe.createdAt)}
          </RecipePropertyRow>
          {recipe.copiedFrom && (
            <RecipePropertyRow icon={<UsersIcon size={14} />} label="From">
              <Link
                className={styles.sourceLink}
                href={`/community/${recipe.copiedFrom.id}`}
              >
                {recipe.copiedFrom.name ?? "Community"}
              </Link>
            </RecipePropertyRow>
          )}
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
