import { Menu as BaseMenu } from "@base-ui/react/menu";
import {
  CalendarBlankIcon,
  CookingPotIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/router";

import styles from "./Plan.module.css";
import { isRecipeItem, type PlanItem } from "./planApi";
import { usePlanChange } from "./usePlan";
import { Menu, MenuContent, MenuItem } from "../Menu";
import { formatScale, SCALES } from "../ScaleControl/ScaleControl";

type PlanEntryMenuProps = {
  open: boolean;
  /** The entry's options button. */
  anchor: HTMLElement;
  date: string;
  item: PlanItem;
  onEdit: () => void;
  onMove: () => void;
  /** Adds something else to the same day. */
  onAdd: () => void;
  onClose: () => void;
};

/** What can be done to a planned entry. One menu serves the whole week. */
export const PlanEntryMenu = ({
  open,
  anchor,
  date,
  item,
  onEdit,
  onMove,
  onAdd,
  onClose,
}: PlanEntryMenuProps) => {
  const change = usePlanChange();
  const router = useRouter();
  const recipe = isRecipeItem(item) ? item : null;
  return (
    <Menu open={open} onOpenChange={(next) => !next && onClose()}>
      <MenuContent
        anchor={anchor}
        align="end"
        sideOffset={0}
        aria-label="Options"
        finalFocus={() => anchor}
      >
        {recipe?.recipe && (
          <MenuItem
            startIcon={<CookingPotIcon />}
            onSelect={() =>
              void router.push(
                `/recipes/${recipe.recipeId}?cook=${recipe.scale}`,
              )
            }
          >
            Cook
          </MenuItem>
        )}
        {!recipe && (
          <MenuItem startIcon={<PencilSimpleIcon />} onSelect={onEdit}>
            Edit
          </MenuItem>
        )}
        <MenuItem startIcon={<CalendarBlankIcon />} onSelect={onMove}>
          Move to…
        </MenuItem>
        <MenuItem startIcon={<PlusIcon />} onSelect={onAdd}>
          Add another
        </MenuItem>
        <MenuItem
          startIcon={<TrashIcon />}
          onSelect={() => change({ type: "remove", date, id: item.id })}
        >
          Remove
        </MenuItem>
        {recipe && (
          <BaseMenu.RadioGroup
            className={styles.sizes}
            aria-label="Recipe size"
            value={recipe.scale}
            onValueChange={(scale: number) =>
              change({ type: "update", date, id: item.id, scale })
            }
          >
            {SCALES.map((scale) => (
              <BaseMenu.RadioItem
                key={scale}
                value={scale}
                className={styles.size}
              >
                {formatScale(scale)}
              </BaseMenu.RadioItem>
            ))}
          </BaseMenu.RadioGroup>
        )}
      </MenuContent>
    </Menu>
  );
};
