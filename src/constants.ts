import { Game } from "./types";

export const GAMES: Game[] = [
  {
    id: "retro-arcade",
    title: "Star Striker",
    description: "Blast through waves of enemy ships in this high-octane 8-bit space shooter.",
    category: "Arcade",
    players: "1 Player",
    coverImage: "https://picsum.photos/seed/arcade/800/450",
    icon: "Rocket",
  },
  {
    id: "logic-puzzle",
    title: "Zen Blocks",
    description: "Unwind with elegant logic puzzles that challenge your spatial reasoning.",
    category: "Puzzle",
    players: "1-2 Players",
    coverImage: "https://picsum.photos/seed/puzzle/800/450",
    icon: "Brain",
  },
  {
    id: "speed-typer",
    title: "Neon Keys",
    description: "Race against the clock to prove you're the fastest typist in the digital realm.",
    category: "Action",
    players: "1 Player",
    coverImage: "https://picsum.photos/seed/typing/800/450",
    icon: "Keyboard",
  },
  {
    id: "memory-match",
    title: "Card Quest",
    description: "Test your memory by matching pairs of mystical artifacts in this friendly challenge.",
    category: "Casual",
    players: "1-4 Players",
    coverImage: "https://picsum.photos/seed/memory/800/450",
    icon: "LayoutGrid",
  }
];
