import {
  useMutation,
  useQuery,
  useQueryClient,
  type Query,
  type QueryClient,
} from "@tanstack/react-query";

import { applyPlanOp, type PlanOp } from "src/utils/mealPlanOps";
import {
  PLAN_KEY,
  planQueryOptions,
  postPlanOp,
  type PlanDay,
  type PlanItem,
} from "./planApi";
import { addDays } from "./planDates";

/** The newest loaded range that contains start to end. */
const covering = (queryClient: QueryClient, start: string, end: string) =>
  queryClient
    .getQueryCache()
    .findAll({ queryKey: [PLAN_KEY] })
    .filter(({ queryKey, state }) => {
      const [, from, to] = queryKey as [string, string, string];
      return state.data !== undefined && from <= start && to >= end;
    })
    .map((query) => query as unknown as Query<PlanDay[]>)
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
    .at(0);

/**
 * Loads the weeks around this one in a single request, so taps through them
 * stay ahead of the network. Six weeks is the most the API returns at once.
 */
export const prefetchAround = (
  queryClient: QueryClient,
  week: string,
): void => {
  const near = covering(queryClient, addDays(week, -14), addDays(week, 20));
  if (!near || near.state.isInvalidated || near.isStaleByTime(60 * 1000)) {
    void queryClient.prefetchQuery(
      planQueryOptions(addDays(week, -14), addDays(week, 27)),
    );
  }
};

/** The planned days from start to end, inclusive. Unplanned days are absent. */
export const usePlanRange = (start: string, end: string, enabled = true) => {
  const queryClient = useQueryClient();
  return useQuery({
    ...planQueryOptions(start, end),
    enabled,
    initialData: () =>
      covering(queryClient, start, end)?.state.data?.filter(
        ({ date }) => date >= start && date <= end,
      ),
    initialDataUpdatedAt: () => {
      const state = covering(queryClient, start, end)?.state;
      return state?.isInvalidated ? 0 : state?.dataUpdatedAt;
    },
  });
};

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
      void import("sonner").then(({ toast }) =>
        toast.error("Couldn't save that change. Try again."),
      );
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
