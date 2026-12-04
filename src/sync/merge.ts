/** Last-write-wins per row. Compares instants because Postgres and JS format timestamps differently. */
export function mergeRow(
  local: { updated_at: string } | undefined,
  remote: { updated_at: string },
): 'take-remote' | 'keep-local' {
  if (!local) return 'take-remote'
  return Date.parse(remote.updated_at) > Date.parse(local.updated_at) ? 'take-remote' : 'keep-local'
}
