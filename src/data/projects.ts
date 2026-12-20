export interface Tool {
  title: string;
  repo: string;
  description: string;
  tags: string[];
  language: 'Swift';
  postLink: string;
  version: string;
  install: string;
}

export interface Game {
  title: string;
  description: string;
  tags: string[];
  status: string;
}

export const tool: Tool = {
  title: 'screengrab',
  repo: 'https://github.com/FlorianRiquelme/screengrab',
  description:
    'screenshot to ai agent in three keystrokes. a macos menu bar app: capture, copy the path, paste it into claude code or codex. markup, blur, scrolling capture, text recognition and screen recording, all on your mac.',
  tags: ['swift', 'macos'],
  language: 'Swift',
  postLink: '/blog/screengrab-1-0/',
  version: 'v1.0.0',
  install: 'brew install --cask FlorianRiquelme/tap/screengrab',
};

export const game: Game = {
  title: 'kingpin',
  description:
    'a single-player, first-person crime drama for adults. you check in at a motel with $120 and build an organization from there. in development on unreal engine 5.9, built with a fleet of coding agents.',
  tags: ['unreal engine', 'c++', 'game'],
  status: 'in development',
};
