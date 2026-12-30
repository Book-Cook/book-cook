import { useFollow } from "src/clientToServer/fetch/community";
import { Button } from "../Button";

export const FollowButton = ({
  cook,
  isFollowing,
  isQuiet,
}: {
  cook: string;
  isFollowing: boolean;
  /** Where something else is the main thing to do. */
  isQuiet?: boolean;
}) => {
  const follow = useFollow();
  return (
    <Button
      variant={isFollowing || isQuiet ? "secondary" : "primary"}
      aria-pressed={isFollowing}
      onClick={() => void follow(cook, !isFollowing)}
    >
      {isFollowing ? "Following" : "Follow"}
    </Button>
  );
};
