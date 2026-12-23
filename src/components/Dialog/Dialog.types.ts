import type { ReactNode } from "react";
import type { Dialog } from "@base-ui/react/dialog";

export type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

export type DialogContentProps = Omit<Dialog.Popup.Props, "className"> & {
  withCloseButton?: boolean;
};
