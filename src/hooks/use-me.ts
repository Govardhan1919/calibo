import { getRouteApi } from "@tanstack/react-router";
import type { Me, Role } from "@/lib/queries";

const authed = getRouteApi("/_authenticated");

export type SignedInMe = Me & { role: Role };

/** The signed-in person and their role, resolved by the /_authenticated gate. */
export function useMe(): SignedInMe {
  return authed.useRouteContext().me;
}
