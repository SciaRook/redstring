import { QueryClient } from "@tanstack/react-query"

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false, networkMode: "always" },
  },
})

// Every query about one case starts with this
export function caseKey(caseName: string) {
  return ["case", caseName] as const
}

// Notes are opened by path. They sit apart from case keys
export function noteKey(path: string) {
  return ["note", path] as const
}
