import { useEffect, useRef, useState } from "react";
import { GearSixIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import type { MenuRowProps } from "./LazyMenuRow";
import { SidebarItem } from "./SidebarItem";
import { Avatar } from "../Avatar";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";

import { signOutAndClear } from "../../utils/appCache";

export type ProfileMenuProps = MenuRowProps & {
  profileName: string;
  profileImage?: string;
};

export const ProfileMenu = ({
  profileName,
  profileImage,
  defaultOpen = false,
  autoFocus = false,
  iconOnly,
  className,
}: ProfileMenuProps): React.ReactElement => {
  const router = useRouter();
  const viewer = useSession().data?.user?.id;

  // The trigger is the whole sidebar row, so start-aligning the menu lines it
  // up with the row's padding edge. Shift it by the avatar's offset inside the
  // row (which differs between the expanded and collapsed sidebar) so the
  // menu starts where the avatar does.
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [avatarOffset, setAvatarOffset] = useState(0);
  const [open, setOpen] = useState(false);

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
      <MenuTrigger>
        <SidebarItem
          ref={triggerRef}
          icon={<Avatar name={profileName} imageURL={profileImage} size="sm" />}
          label={profileName}
          iconOnly={iconOnly}
          className={className}
        />
      </MenuTrigger>
      <MenuContent
        side={iconOnly ? "bottom" : "top"}
        align={iconOnly ? "end" : "start"}
        alignOffset={iconOnly ? 0 : avatarOffset}
        // The focus ring would show on the row after a click or tap.
        finalFocus={(closedWith) => closedWith === "keyboard"}
      >
        {viewer && (
          <MenuItem
            startIcon={<UserIcon />}
            onSelect={() => router.push(`/cooks/${viewer}`)}
          >
            Your profile
          </MenuItem>
        )}
        <MenuItem
          startIcon={<GearSixIcon />}
          onSelect={() => router.push("/settings")}
        >
          Settings
        </MenuItem>
        <MenuItem
          startIcon={<SignOutIcon />}
          onSelect={() => void signOutAndClear()}
        >
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};
