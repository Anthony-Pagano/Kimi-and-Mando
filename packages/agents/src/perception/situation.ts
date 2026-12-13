// What an agent's turn knows besides the world: what the other one just said,
// whether talking is still allowed (the conversation cap), and why their last
// choice didn't work.

export interface Situation {
  /** What the other agent said since this one last thought, or null. */
  readonly heard: string | null;
  /** Kimi's turns only: he said it this very moment, so he still hears one answer, whatever he's starting. Left out: no. */
  readonly justSpoke?: boolean;
  /** False once the conversation has hit its cap: someone has to act. */
  readonly talkAllowed: boolean;
  /** Why this agent's last choice didn't work, shown once. */
  readonly lastRejection: string | null;
}
