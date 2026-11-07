export function frontMatter(title: string, author: string, date: string): string {
  return ["---", `title: "${title}"`, `author: "${author}"`, `date: "${date}"`, "titlepage: true", "toc: true", "---", ""].join("\n")
}
