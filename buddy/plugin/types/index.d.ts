export type Stage = 'smooth' | 'stubble' | 'bushy' | 'rugged' | 'hermit'
export type Anim = { scene: 'idle' | 'grow' | 'shave' | 'bored'; from: Stage; to: Stage; frame: number }

declare module 'claude-code' {
  interface PluginState {
    'promptfuzz-buddy': { anim: Shaped<Anim>; cells: string[]; bubble: string; bubbleFrom: 'dad' | 'kid'; name: string }
  }
}
