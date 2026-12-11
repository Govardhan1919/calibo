import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { friendlyError } from "@/lib/format";

/** A write with consistent feedback: success toast, readable error toast, and fresh lists afterwards. */
export function useAct<V = void>(
  fn: (vars: V) => Promise<unknown>,
  opts: { success?: string; onDone?: () => void } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      if (opts.success) toast.success(opts.success);
      opts.onDone?.();
      await qc.invalidateQueries();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
}
