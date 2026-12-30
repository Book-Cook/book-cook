import type * as React from "react";

export interface SearchBoxProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "onChange"
> {
  /**
   * Called when the input value changes.
   */
  onChange?: (
    event: React.ChangeEvent<HTMLInputElement>,
    value: string,
  ) => void;
  /**
   * Shows a clear button that resets the input to empty.
   */
  allowClear?: boolean;
}

export type SearchButtonProps = {
  /** What was searched for. */
  value: string;
  placeholder: string;
  label: string;
  onClick: () => void;
  onClear: () => void;
};
