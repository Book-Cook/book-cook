import { forwardRef, useEffect, useState } from "react";
import { CameraIcon, TrashIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import { Button } from "src/components/Button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "src/components/Menu";
import styles from "./RecipeCoverUpload.module.css";
import type { RecipeCoverUploadProps } from "./RecipeCoverUpload.types";
import { useCoverUpload } from "./useCoverUpload";

export const RecipeCoverUpload = forwardRef<
  HTMLInputElement,
  RecipeCoverUploadProps
>(({ recipeId, imageURL, onPhotoShownChange }, externalRef) => {
  const {
    uploadState,
    isUploading,
    displayUrl,
    hasImage,
    setInputRef,
    handleFileSelect,
    handleRemoveCover,
    internalRef,
  } = useCoverUpload({ recipeId, imageURL, externalRef });
  const [brokenUrl, setBrokenUrl] = useState<string>();
  const photoShown = hasImage && displayUrl !== brokenUrl;

  useEffect(() => {
    onPhotoShownChange?.(photoShown);
  }, [photoShown, onPhotoShownChange]);

  return (
    <div className={clsx(styles.root, hasImage && styles.hasCover)}>
      <input
        ref={setInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className={styles.hiddenInput}
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleFileSelect(file);
          }
          e.target.value = "";
        }}
      />

      {hasImage &&
        (!photoShown ? (
          // Keeps the header's shape so the photo can still be changed.
          <div className={styles.cover} />
        ) : (
          // A plain img, not next/image: the cover can be any host, a blob
          // preview mid-upload, or a URL with characters CSS url() can't hold.
          <img
            className={styles.cover}
            src={displayUrl}
            alt="Recipe cover photo"
            referrerPolicy="no-referrer"
            decoding="async"
            onError={() => setBrokenUrl(displayUrl)}
          />
        ))}

      {uploadState.status === "uploading" && (
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${uploadState.progress}%` }}
          />
        </div>
      )}

      {/* Overlay: only shown when a cover image is present */}
      {hasImage && (
        <div className={styles.overlay}>
          {isUploading ? (
            <Button
              variant="ghost"
              size="sm"
              shape="square"
              isLoading
              disabled
              aria-label="Uploading cover"
            />
          ) : (
            <Menu>
              <MenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  shape="square"
                  startIcon={<CameraIcon size={16} weight="bold" />}
                  aria-label="Cover photo options"
                />
              </MenuTrigger>
              <MenuContent align="center">
                <MenuItem
                  startIcon={<CameraIcon size={14} />}
                  onSelect={() => internalRef.current?.click()}
                >
                  Change cover
                </MenuItem>
                <MenuSeparator />
                <MenuItem
                  startIcon={<TrashIcon size={14} />}
                  onSelect={() => void handleRemoveCover()}
                  destructive
                >
                  Remove cover
                </MenuItem>
              </MenuContent>
            </Menu>
          )}
        </div>
      )}
    </div>
  );
});

RecipeCoverUpload.displayName = "RecipeCoverUpload";
