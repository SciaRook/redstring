// Update this if the repo moves.
export const REDSTRING_REPO_URL = "https://github.com/SciaRook/RedString"

const LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACwAAAAsCAYAAAAehFoBAAAD9UlEQVR42s2YTU4bMRTH4yE7kAg3YJGg7pgbNNMegHACpicgWbBt6ZoFuUHDCaCsiwIn6LBDClI5wiCRHR33/VM7MsYefyShHcmK5Xl++Y39/J7fSxrac35+nlPrNv7xAwaw6OOJDssY++ahLF0CkFMHWHToJAaW5MaLAkNHDHQiIHqBsK0l7HorELqnrrDvFg+XBDuHFjp9nhljcxUHZpyms4/KiqJctu5k6bDv3m3/nk7HaOj/18DjTietnp9/Ms5TNPQx9hbArRgzqDjXD+RsTJpIhH37AYtTmYb40Zm9MjYwKBvotuyj2+a1JHDh6XLKOj/6cTIZkcKBonyAMYcfLz1dZzEH3t/fv+Ccf/KAzknu1vFRhaX/Ckboyl2wYAPjC5OggZELmmSwGl0d+vLyco/ae9sW4x1kDLBdodMFO98lZrr8GOynpIkZTSyEDJRek9yupjxrHR01KjqDYjWy8uSkoYfyWFjjoQtZ6QW8UxSs1UsEQEc9sbC1gaMOellBIBTWGels0Eu+/HjDruQuseoncUScVx6DVuHR1Pd96uabMgxv4BpY1Tt0Q6B95rugk1BY+GL4YZxw4Ze9oLX5KXTY5tdBJzGwON3SxflA67DK/GDoJAZWpCstHZrag4H3QYcV3iGNgWaRsNawPW63u2pozu7vr123MDG/FEEJIX/T5u6sWbMLFvcBalu9Xm9Lwjp8egFZzFEuT42AlbZnzT6w6n1AZhzjnZ0DWt3P4o5boo8xNeMw3Pi8oOX/29xaLlfNBQuYq3b7S/X09KuqKmxbJrYdLcMY3kFGgtdBy91Q78k+frjUv8wGi+yYuseOkI13x7NM2gFty0RiQ/OFDovsWHn/SKt0Rr9f0UR/vrWQNUBfhABEF1L4dDpUYQHH1tf7esIJOMjSSh5I6Go6xY7036wugQKJBJCwHyaT3FTpwRjeidWWtnUYW2SJAqYCSe+FGdDKOu++f2UeLTpWXvnpKU5y5FNDE3WLkVFHhA0vUrQrViRr9FyyLoFDcRaQ28xdWMKY98e+kFV0eNz0zsCo1yVyb2jO539MgcG72Ed1tq5JhwdsbrRhb2jGCqV/ELCte0YdnrC2ukTusjWaNFK0blPYdXqJmQzJGnVY7F2HratL1G5XNpkUvNH4rgyd/uh0Dm3y4t3p/BtpLnT41C6CIx22hRm2fa3Z7JMvhU1uigg2vOp0+gQzTDifwVSMpQwRTVlZ+OK1jY3c9l8L+2GbXWd3dw906rtqMAAYwAn6Gg19HRZzTH7bZK/RgcMKTduaNJvwEjceam4gazIFX1hj9dJVGbdlF0iNOGM5xxWR813hCW7pDwpa6ZFMlUJ0mp4/71CBZ4thyTAAAAAASUVORK5CYII="

export function reportWatermark(repoUrl: string = REDSTRING_REPO_URL): string {
  return [
    "",
    "---",
    "",
    `![](${LOGO})`,
    "",
    `*Report created with [RedString](${repoUrl}), the ethical hacker's workbench. Source code: ${repoUrl}*`,
    "",
  ].join("\n")
}

export function reportWatermarkHtml(repoUrl: string = REDSTRING_REPO_URL): string {
  return (
    `<div class="report-watermark">` +
    `<img class="rw-logo" src="${LOGO}" alt="RedString" />` +
    `<p><em>Report created with <a href="${repoUrl}">RedString</a>, the ethical hacker's workbench. Source code: <a href="${repoUrl}">${repoUrl}</a></em></p>` +
    `</div>`
  )
}
