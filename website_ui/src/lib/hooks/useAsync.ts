"use client";

import { useEffect, useState, type DependencyList } from "react";

export interface AsyncState<T> {
  data?: T;
  error?: Error;
  isLoading: boolean;
}

/**
 * Runs an async loader whenever `deps` change. Results of a stale run are discarded, and the previous
 * data is kept while reloading so charts do not flash empty between months.
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ isLoading: true });
  useEffect(() => {
    let isCurrent = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mark as loading but keep stale data to avoid flicker
    setState((previous) => ({ ...previous, isLoading: true, error: undefined }));
    load()
      .then((data) => isCurrent && setState({ data, isLoading: false }))
      .catch((error: unknown) => isCurrent && setState({
        error: error instanceof Error ? error : new Error(String(error)),
        isLoading: false,
      }));
    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass the loader's inputs as deps
  }, deps);
  return state;
}
