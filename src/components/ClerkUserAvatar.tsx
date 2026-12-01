"use client";

import { useSyncExternalStore } from "react";
import { UserButton } from "@clerk/nextjs";

const emptySubscribe = () => () => {};

export function ClerkUserAvatar() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-7 w-7 shrink-0 rounded-full border border-ink-black bg-paper-white"
      />
    );
  }

  return <UserButton />;
}
