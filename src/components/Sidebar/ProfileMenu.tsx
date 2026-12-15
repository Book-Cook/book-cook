import { useEffect, useRef, useState } from "react";
import { GearSixIcon, SignOutIcon } from "@phosphor-icons/react";
import { useRouter } from "next/router";

import styles from "./AppSidebar.module.css";
import { SidebarItem } from "./SidebarItem";
import { Avatar } from "../Avatar";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";

import { signOutAndClear } from "../../utils/appCache";

export type ProfileMenuProps = {
  profileName: string;
  profileImage?: string;
  onMenuOpenChange?: (open: boolean) => void;
  /** Open as soon as it mounts: the placeholder row was clicked first. */
  defaultOpen?: boolean;
  /** Take focus on mount: the placeholder row had focus when it was swapped. */
  autoFocus?: boolean;
};

export const ProfileMenu = ({
  profileName,
  profileImage,
  onMenuOpenChange,
  defaultOpen = false,
  autoFocus = false,
}: ProfileMenuProps): React.ReactElement => {
  const router = useRouter();

  // The trigger is the whole sidebar row, so start-aligning the menu lines it
  // up with the row's padding edge. Shift it by the avatar's offset inside the
  // row (which differs between the expanded and collapsed sidebar) so the
  // menu starts where the avatar does.
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [avatarOffset, setAvatarOffset] = useState(0);
  const [open, setOpen] = useState(false);

  // Radix hands focus back to the trigger on close, and the browser shows
  // the focus ring for it. Skip that when the menu was closed with the
  // pointer; keyboard closes still restore focus so keyboard users keep
  // their place.
  const closedWithPointerRef = useRef(false);

  const handleMenuOpenChange = (nextOpen: boolean): void => {
    const trigger = triggerRef.current;
    const avatar = trigger?.firstElementChild;
    if (nextOpen && trigger && avatar) {
      setAvatarOffset(
        avatar.getBoundingClientRect().left -
          trigger.getBoundingClientRect().left,
      );
    }
    setOpen(nextOpen);
    onMenuOpenChange?.(nextOpen);
  };

  useEffect(() => {
    if (autoFocus || defaultOpen) {
      triggerRef.current?.focus({ preventScroll: true });
    }
    if (defaultOpen) {
      handleMenuOpenChange(true);
    }
    // Runs once on mount, replaying what happened to the placeholder row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Menu open={open} onOpenChange={handleMenuOpenChange}>
      <MenuTrigger asChild>
        <SidebarItem
          ref={triggerRef}
          icon={<Avatar name={profileName} imageURL={profileImage} size="sm" />}
          label={profileName}
        />
      </MenuTrigger>
      <MenuContent
        side="top"
        align="start"
        alignOffset={avatarOffset}
        onPointerDown={() => {
          closedWithPointerRef.current = true;
        }}
        onKeyDown={() => {
          closedWithPointerRef.current = false;
        }}
        onPointerDownOutside={() => {
          closedWithPointerRef.current = true;
        }}
        onCloseAutoFocus={(event) => {
          if (closedWithPointerRef.current) {
            event.preventDefault();
          }
          closedWithPointerRef.current = false;
        }}
      >
        <MenuItem
          className={styles.menuItem}
          startIcon={<GearSixIcon size={16} />}
          onSelect={() => router.push("/settings")}
        >
          Settings
        </MenuItem>
        <MenuItem
          className={styles.menuItem}
          startIcon={<SignOutIcon size={16} />}
          onSelect={() => void signOutAndClear()}
        >
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};
