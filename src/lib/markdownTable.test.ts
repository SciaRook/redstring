import { describe, it, expect } from "vitest"
import { markdownTable } from "./markdownTable"

describe("markdownTable", () => {
  it("builds a header, divider and one row per entry", () => {
    expect(markdownTable(["Host", "IP"], [["web01", "10.0.0.5"]])).toBe(
      ["| Host | IP |", "|---|---|", "| web01 | 10.0.0.5 |"].join("\n")
    )
  })

  it("keeps a pipe or line break inside its cell", () => {
    const table = markdownTable(["Entry"], [["cat a | grep b\nsecond line"]])
    expect(table.split("\n")[2]).toBe("| cat a \\| grep b second line |")
  })
})
