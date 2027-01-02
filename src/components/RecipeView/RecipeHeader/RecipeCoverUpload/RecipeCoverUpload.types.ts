export type RecipeCoverUploadProps = {
  recipeId: string;
  imageURL: string;
  /** Whether a photo is actually on screen (a failed load counts as none). */
  onPhotoShownChange?: (shown: boolean) => void;
};

export type UploadState =
  | { status: "idle" }
  | { status: "working" }
  | { status: "uploading"; progress: number };
