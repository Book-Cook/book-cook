import { CameraIcon, TrashIcon } from "@phosphor-icons/react";

import { Button } from "src/components/Button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "src/components/Menu";
import type { DeferredMenuProps } from "src/hooks/useDeferredMenu";

type CoverMenuProps = DeferredMenuProps & {
  onChange: () => void;
  onRemove: () => void;
};

export const CoverMenu = ({
  onChange,
  onRemove,
  defaultOpen,
  autoFocus,
}: CoverMenuProps): React.ReactElement => (
  <Menu defaultOpen={defaultOpen}>
    <MenuTrigger asChild>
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
      <MenuItem startIcon={<CameraIcon size={14} />} onSelect={onChange}>
        Change cover
      </MenuItem>
      <MenuSeparator />
      <MenuItem
        startIcon={<TrashIcon size={14} />}
        onSelect={onRemove}
        destructive
      >
        Remove cover
      </MenuItem>
    </MenuContent>
  </Menu>
);
