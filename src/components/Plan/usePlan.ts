import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { applyPlanOp, type PlanOp } from "src/utils/mealPlanOps";
import {
  PLAN_KEY,
  planQueryOptions,
  postPlanOp,
  type PlanDay,
  type PlanItem,
} from "./planApi";

/** The planned days from start to end, inclusive. Unplanned days are absent. */
export const usePlanRange = (start: string, end: string, enabled = true) =>
  useQuery({ ...planQueryOptions(start, end), enabled });

/** Applies the change to every cached range, as the server will. */
const applyToCache = (queryClient: QueryClient, op: PlanOp<PlanItem>) => {
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: [PLAN_KEY] })) {
    const [, start, end] = query.queryKey as [string, string, string];
    const days = queryClient.getQueryData<PlanDay[]>(query.queryKey);
    if (!days) {
      continue;
    }
    const changed = applyPlanOp(
      op,
      (date) => days.find((day) => day.date === date)?.items ?? [],
    ).filter(({ date }) => date >= start && date <= end);
    if (changed.length === 0) {
      continue;
    }
    queryClient.setQueryData<PlanDay[]>(
      query.queryKey,
      [
        ...days.filter(({ date }) => !changed.some((day) => day.date === date)),
        ...changed.filter(({ items }) => items.length > 0),
      ].sort((a, b) => a.date.localeCompare(b.date)),
    );
  }
};

/**
 * Changes the plan. The change shows at once; saves go out one at a time in
 * order, and a failed one puts the plan back as the server has it.
 */
export const usePlanChange = () => {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationKey: [PLAN_KEY],
    scope: { id: PLAN_KEY },
    mutationFn: postPlanOp,
    onMutate: async (op) => {
      await queryClient.cancelQueries({ queryKey: [PLAN_KEY] });
      applyToCache(queryClient, op);
    },
    onError: () => {
      toast.error("Couldn't save that change. Try again.");
      void queryClient.invalidateQueries({ queryKey: [PLAN_KEY] });
    },
    onSuccess: () => {
      // Refetching while more changes are queued would briefly undo them.
      if (queryClient.isMutating({ mutationKey: [PLAN_KEY] }) <= 1) {
        void queryClient.invalidateQueries({ queryKey: [PLAN_KEY] });
      }
    },
  });
  return mutate;
};
