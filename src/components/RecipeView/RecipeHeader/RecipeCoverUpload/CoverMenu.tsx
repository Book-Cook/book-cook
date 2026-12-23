import { CameraIcon } from "@phosphor-icons/react";

import { Button } from "src/components/Button";
import {
  Menu,
  MenuContent,
  MenuDeleteItem,
  MenuItem,
  MenuTrigger,
} from "src/components/Menu";
import type { DeferredMenuProps } from "src/hooks/useDeferredMenu";

type CoverMenuProps = DeferredMenuProps & {
  onChange: () => void;
  onDelete: () => void;
};

export const CoverMenu = ({
  onChange,
  onDelete,
  defaultOpen,
  autoFocus,
}: CoverMenuProps): React.ReactElement => (
  <Menu defaultOpen={defaultOpen}>
    <MenuTrigger>
      <Button
        variant="ghost"
        size="sm"
        shape="square"
        startIcon={<CameraIcon size={16} weight="bold" />}
        aria-label="Cover photo options"
        autoFocus={autoFocus}
      />
    </MenuTrigger>
    <MenuContent align="center">
      <MenuItem startIcon={<CameraIcon />} onSelect={onChange}>
        Change cover
      </MenuItem>
      <MenuDeleteItem onSelect={onDelete} />
    </MenuContent>
  </Menu>
);
