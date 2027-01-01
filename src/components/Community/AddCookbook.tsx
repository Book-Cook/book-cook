import * as React from "react";

import { Button } from "../Button";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadDialog = () =>
  import("./AddCookbookDialog").then((module) => module.AddCookbookDialog);

/** For curators: opens the dialog that publishes a cookbook. */
export const AddCookbook = (): React.ReactElement => {
  const [AddCookbookDialog, requestDialog] = useIdleImport(loadDialog);
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          requestDialog();
          setIsOpen(true);
        }}
      >
        Add cookbook
      </Button>
      {isOpen && AddCookbookDialog && (
        <AddCookbookDialog onClose={() => setIsOpen(false)} />
      )}
    </>
  );
};
