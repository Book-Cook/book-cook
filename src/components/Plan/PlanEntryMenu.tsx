import {
  CalendarBlankIcon,
  CookingPotIcon,
  ResizeIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/router";

import { isRecipeItem, type PlanItem } from "./planApi";
import { usePlanChange } from "./usePlan";
import {
  Menu,
  MenuContent,
  MenuDeleteItem,
  MenuItem,
  MenuOptions,
} from "../Menu";
import { formatScale, SCALES } from "../ScaleControl/ScaleControl";

const SIZES = SCALES.map((value) => ({ value, label: formatScale(value) }));

type PlanEntryMenuProps = {
  open: boolean;
  /** The entry's options button. */
  anchor: HTMLElement;
  date: string;
  item: PlanItem;
  onMove: () => void;
  onClose: () => void;
};

/** What can be done to a planned entry. One menu serves the whole week. */
export const PlanEntryMenu = ({
  open,
  anchor,
  date,
  item,
  onMove,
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
        <MenuItem startIcon={<CalendarBlankIcon />} onSelect={onMove}>
          Move
        </MenuItem>
        {recipe && (
          <MenuOptions
            label="Size"
            startIcon={<ResizeIcon />}
            options={SIZES}
            value={recipe.scale}
            onValueChange={(scale) =>
              change({ type: "update", date, id: item.id, scale })
            }
          />
        )}
        <MenuDeleteItem
          onSelect={() => change({ type: "remove", date, id: item.id })}
        />
      </MenuContent>
    </Menu>
  );
};
