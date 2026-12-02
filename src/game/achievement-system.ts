import { JsonStorage, storageKeys } from './storage';

export interface LeaderboardEntry {
  rank: number;
  playerName: string;
  points: number;
  challengesCompleted: number;
  timestamp: number;
}

export interface AchievementState {
  points: number;
  badges: string[];
  completed: string[];
  streak: number;
  lastCompletedDay?: string;
  playerName: string;
  leaderboard: Omit<LeaderboardEntry, 'rank'>[];
  milestonesShown: string[];
}

export const milestones = [
  { id: 'points-50', reached: (state: AchievementState) => state.points >= 50 },
  { id: 'challenges-5', reached: (state: AchievementState) => state.completed.length >= 5 },
] as const;

const empty = (): AchievementState => ({ points: 0, badges: [], completed: [], streak: 0, playerName: '', leaderboard: [], milestonesShown: [] });

function day(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function sanitize(value: unknown): AchievementState {
  const state = empty();
  if (!value || typeof value !== 'object') return state;
  const saved = value as Partial<AchievementState>;
  const strings = (list: unknown) => Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [];
  state.points = Number.isFinite(saved.points) ? Math.max(0, Number(saved.points)) : 0;
  state.badges = strings(saved.badges);
  state.completed = strings(saved.completed);
  state.milestonesShown = strings(saved.milestonesShown);
  state.streak = Number.isInteger(saved.streak) ? Number(saved.streak) : 0;
  state.lastCompletedDay = typeof saved.lastCompletedDay === 'string' ? saved.lastCompletedDay : undefined;
  state.playerName = typeof saved.playerName === 'string' ? saved.playerName.slice(0, 24) : '';
  state.leaderboard = Array.isArray(saved.leaderboard) ? saved.leaderboard.filter(entry =>
    entry && typeof entry.playerName === 'string' && Number.isFinite(entry.points) && Number.isFinite(entry.timestamp)) : [];
  return state;
}

export class AchievementSystem {
  private state: AchievementState;

  constructor(private readonly storage = new JsonStorage()) {
    this.state = sanitize(storage.read(storageKeys.achievements, null));
  }

  get snapshot(): Readonly<AchievementState> {
    return this.state;
  }

  isCompleted(id: string): boolean {
    return this.state.completed.includes(id);
  }

  setPlayerName(name: string): void {
    this.state.playerName = name.trim().slice(0, 24);
    this.save();
  }

  // Awards points and the badge once per challenge. Returns milestones crossed by this completion.
  complete(challengeId: string, points: number, now = Date.now()): { awarded: boolean; milestones: string[] } {
    if (this.isCompleted(challengeId)) return { awarded: false, milestones: [] };
    const clamped = Math.min(100, Math.max(10, Math.round(points)));
    const today = day(now);
    const yesterday = day(now - 86_400_000);
    this.state.streak = this.state.lastCompletedDay === today ? this.state.streak
      : this.state.lastCompletedDay === yesterday ? this.state.streak + 1 : 1;
    this.state.lastCompletedDay = today;
    this.state.points += clamped;
    this.state.completed.push(challengeId);
    this.state.badges.push(challengeId);
    this.state.leaderboard.push({
      playerName: this.state.playerName || 'Player',
      points: this.state.points,
      challengesCompleted: this.state.completed.length,
      timestamp: now,
    });
    this.state.leaderboard = this.state.leaderboard.sort((a, b) => b.points - a.points || a.timestamp - b.timestamp).slice(0, 20);
    const crossed = milestones.filter(milestone => milestone.reached(this.state) && !this.state.milestonesShown.includes(milestone.id))
      .map(milestone => milestone.id);
    this.state.milestonesShown.push(...crossed);
    this.save();
    return { awarded: true, milestones: crossed };
  }

  leaderboard(minimumRows = 5): Array<LeaderboardEntry | undefined> {
    const rows: Array<LeaderboardEntry | undefined> = this.state.leaderboard.map((entry, index) => ({ ...entry, rank: index + 1 }));
    while (rows.length < minimumRows) rows.push(undefined);
    return rows;
  }

  private save(): void {
    this.storage.write(storageKeys.achievements, this.state);
  }
}
