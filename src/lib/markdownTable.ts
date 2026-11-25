// A pipe would end the cell and a line break would end the row
function escapeCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ")
}

function tableRow(cells: readonly string[]): string {
  return `| ${cells.map(escapeCell).join(" | ")} |`
}

export function markdownTable(header: readonly string[], rows: readonly (readonly string[])[]): string {
  const divider = `|${header.map(() => "---").join("|")}|`
  return [tableRow(header), divider, ...rows.map(tableRow)].join("\n")
}
