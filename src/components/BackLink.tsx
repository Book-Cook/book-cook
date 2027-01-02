import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";

import { goBack } from "../utils/appHistory";

/** Back to where they were, or to `fallback` when the app opened on this page. */
export const BackLink = ({
  fallback,
  className,
  children,
}: {
  fallback: string;
  className?: string;
  children: ReactNode;
}): React.ReactElement => {
  const router = useRouter();
  return (
    <Link
      href={fallback}
      className={className}
      aria-label="Back"
      onClick={(event) => {
        if (!event.metaKey && !event.ctrlKey) {
          event.preventDefault();
          goBack(router, fallback);
        }
      }}
    >
      {children}
    </Link>
  );
};
