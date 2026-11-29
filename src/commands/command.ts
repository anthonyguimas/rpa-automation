export interface Command {
  run(args: string[]): Promise<void>
}

export function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag)
}

export function positionalArgs(args: string[]): string[] {
  return args.filter((arg) => !arg.startsWith('--'))
}
