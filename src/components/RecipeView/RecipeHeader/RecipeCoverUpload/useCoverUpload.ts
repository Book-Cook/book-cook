import {
  type ForwardedRef,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";

import type { Recipe } from "src/clientToServer";
import { storeRecipeText } from "src/clientToServer/fetch/recipeTexts";
import { PLAN_KEY } from "src/components/Plan/planApi";
import { toast } from "src/utils/toast";
import { sendPhoto, shrinkPhoto } from "./imageUtils";
import type { UploadState } from "./RecipeCoverUpload.types";

interface UseCoverUploadProps {
  recipeId: string;
  imageURL: string;
  externalRef: ForwardedRef<HTMLInputElement>;
}

interface UseCoverUploadReturn {
  uploadState: UploadState;
  previewUrl: string | null;
  isUploading: boolean;
  displayUrl: string | undefined;
  hasImage: boolean;
  setInputRef: (el: HTMLInputElement | null) => void;
  handleFileSelect: (file: File) => Promise<void>;
  handleDeleteCover: () => Promise<void>;
  internalRef: RefObject<HTMLInputElement | null>;
}

/**
 * Manages cover photo upload state, validation, compression, and removal.
 */
export function useCoverUpload({
  recipeId,
  imageURL,
  externalRef,
}: UseCoverUploadProps): UseCoverUploadReturn {
  const internalRef = useRef<HTMLInputElement>(null);
  const [uploadState, setUploadState] = useState<UploadState>({
    status: "idle",
  });
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const isUploading = uploadState.status !== "idle";
  const displayUrl = previewUrl ?? imageURL;
  const hasImage = Boolean(displayUrl);

  const setInputRef = useCallback(
    (el: HTMLInputElement | null) => {
      internalRef.current = el;
      if (typeof externalRef === "function") {
        externalRef(el);
      } else if (externalRef) {
        externalRef.current = el;
      }
    },
    [externalRef],
  );

  /** Puts the saved photo everywhere the recipe shows. */
  const showPhoto = (url: string): void => {
    const recipe = queryClient.getQueryData<Recipe>(["recipe", recipeId]);
    if (recipe) {
      const updated = { ...recipe, imageURL: url };
      queryClient.setQueryData<Recipe>(["recipe", recipeId], updated);
      storeRecipeText(queryClient, updated);
    }
    for (const queryKey of [["recipe", recipeId], ["recipes"], [PLAN_KEY]]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const handleFileSelect = async (file: File) => {
    setUploadState({ status: "working" });
    let preview = "";
    try {
      const photo = await shrinkPhoto(file);
      preview = URL.createObjectURL(photo);
      setPreviewUrl(preview);
      const url = await sendPhoto(photo, recipeId, (progress) =>
        setUploadState({ status: "uploading", progress }),
      );
      showPhoto(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
    setPreviewUrl(null);
    URL.revokeObjectURL(preview);
    setUploadState({ status: "idle" });
  };

  const handleDeleteCover = async () => {
    setUploadState({ status: "working" });
    try {
      const res = await fetch(`/api/recipes/${recipeId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageURL: "" }),
      });
      if (!res.ok) {
        throw new Error("Failed to delete cover");
      }

      showPhoto("");
      setUploadState({ status: "idle" });
    } catch (err) {
      setUploadState({ status: "idle" });
      toast.error(
        err instanceof Error ? err.message : "Failed to delete cover",
      );
    }
  };

  return {
    uploadState,
    previewUrl,
    isUploading,
    displayUrl,
    hasImage,
    setInputRef,
    handleFileSelect,
    handleDeleteCover,
    internalRef,
  };
}
