import { announce } from './accessibility';
import type { AchievementSystem } from './achievement-system';
import type { Breadboard } from './breadboard';
import type { Challenge } from './challenges';
import { tr } from './locale';
import type { SupplySettings } from './power-supply';

type ChallengeModule = typeof import('./challenges');

const levelLabel = (level: Challenge['level']) => ({
  beginner: tr('Beginner', 'Principiante'), intermediate: tr('Intermediate', 'Intermedio'), advanced: tr('Advanced', 'Avanzado'),
})[level];

export function mountChallengePanel(dialog: HTMLDialogElement, achievements: AchievementSystem,
  circuit: () => { board: Breadboard; settings: SupplySettings } | undefined, onComplete: (challenge: Challenge) => void) {
  const score = dialog.querySelector<HTMLElement>('#challenge-score')!;
  const milestone = dialog.querySelector<HTMLElement>('#challenge-milestone')!;
  const list = dialog.querySelector<HTMLOListElement>('#challenge-list')!;
  const current = dialog.querySelector<HTMLElement>('#challenge-current')!;
  const badges = dialog.querySelector<HTMLUListElement>('#challenge-badges')!;
  const table = dialog.querySelector<HTMLTableElement>('#challenge-leaderboard')!;
  const name = dialog.querySelector<HTMLInputElement>('#player-name')!;
  let module: ChallengeModule | undefined;
  let selected: string | undefined;
  const hintsShown = new Map<string, number>();

  name.addEventListener('change', () => {
    achievements.setPlayerName(name.value);
    renderLeaderboard();
  });

  function renderScore(): void {
    const { points, completed, streak } = achievements.snapshot;
    score.textContent = tr(`${points} points · ${completed.length} of ${module?.challenges().length ?? 0} challenges · ${streak}-day streak`,
      `${points} puntos · ${completed.length} de ${module?.challenges().length ?? 0} retos · racha de ${streak} días`);
  }

  function renderBadges(all: Challenge[]): void {
    badges.replaceChildren(...all.map(challenge => {
      const item = document.createElement('li');
      const earned = achievements.isCompleted(challenge.id);
      item.toggleAttribute('data-earned', earned);
      item.textContent = earned ? `★ ${challenge.title}` : tr(`Locked · ${challenge.description}`, `Bloqueada · ${challenge.description}`);
      return item;
    }));
  }

  function renderLeaderboard(): void {
    const head = document.createElement('tr');
    for (const label of [tr('Rank', 'Puesto'), tr('Player', 'Jugador'), tr('Points', 'Puntos'), tr('Challenges', 'Retos'), tr('Date', 'Fecha')]) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      head.append(cell);
    }
    const rows = achievements.leaderboard().map((entry, index) => {
      const row = document.createElement('tr');
      const values = entry ? [String(entry.rank), entry.playerName, String(entry.points), String(entry.challengesCompleted),
        new Date(entry.timestamp).toLocaleDateString()] : [String(index + 1), '—', '—', '—', '—'];
      for (const value of values) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    });
    table.replaceChildren(head, ...rows);
  }

  function renderCurrent(challenge: Challenge): void {
    const heading = document.createElement('h3');
    heading.textContent = challenge.title;
    const meta = document.createElement('p');
    meta.className = 'app-hint';
    meta.textContent = `${levelLabel(challenge.level)} · ${challenge.points} ${tr('points', 'puntos')}`;
    const goal = document.createElement('p');
    goal.textContent = challenge.description;
    const steps = document.createElement('ol');
    for (const step of challenge.steps) {
      const item = document.createElement('li');
      item.textContent = step;
      steps.append(item);
    }
    const shown = hintsShown.get(challenge.id) ?? 0;
    const hints = document.createElement('ol');
    for (const hint of challenge.hints.slice(0, shown)) {
      const item = document.createElement('li');
      item.textContent = hint;
      hints.append(item);
    }
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = achievements.isCompleted(challenge.id) ? tr('Completed.', 'Completado.') : '';
    const actions = document.createElement('div');
    actions.className = 'app-actions';
    const check = document.createElement('button');
    check.type = 'button';
    check.className = 'app-button primary';
    check.textContent = tr('Check my circuit', 'Comprobar mi circuito');
    check.addEventListener('click', () => {
      const active = circuit();
      if (!active) {
        status.textContent = tr('Place a breadboard on the mat first.', 'Primero coloca una protoboard en la base.');
        return;
      }
      if (!challenge.successCriteria(active.board, active.settings)) {
        status.textContent = tr('Not yet. Check the goal or reveal a hint.', 'Todavía no. Revisa el objetivo o muestra una pista.');
        announce(status.textContent);
        return;
      }
      const result = achievements.complete(challenge.id, challenge.points);
      status.textContent = result.awarded
        ? tr(`Challenge complete! +${challenge.points} points.`, `¡Reto completado! +${challenge.points} puntos.`)
        : tr('Already completed. Nice work!', 'Ya estaba completado. ¡Buen trabajo!');
      announce(status.textContent);
      if (result.milestones.length) showMilestone(result.milestones);
      if (result.awarded) onComplete(challenge);
      render();
    });
    const hint = document.createElement('button');
    hint.type = 'button';
    hint.className = 'app-button';
    hint.disabled = shown >= 3;
    hint.textContent = shown >= 3 ? tr('All hints shown', 'Todas las pistas') : tr(`Hint ${shown + 1} of 3`, `Pista ${shown + 1} de 3`);
    hint.addEventListener('click', () => {
      hintsShown.set(challenge.id, Math.min(3, shown + 1));
      renderCurrent(challenge);
      current.querySelector<HTMLButtonElement>('.app-actions button:last-child')?.focus();
    });
    actions.append(check, hint);
    const progress = document.createElement('p');
    progress.className = 'app-hint';
    progress.textContent = tr(`Steps remaining: ${challenge.steps.length}`, `Pasos restantes: ${challenge.steps.length}`);
    current.replaceChildren(heading, meta, goal, steps, progress, ...(shown ? [hints] : []), actions, status);
  }

  function showMilestone(ids: string[]): void {
    milestone.textContent = ids.map(id => id === 'points-50'
      ? tr('Congratulations! You reached 50 points.', '¡Felicidades! Llegaste a 50 puntos.')
      : tr('Congratulations! Five challenges done.', '¡Felicidades! Completaste cinco retos.')).join(' ');
    milestone.hidden = false;
    announce(milestone.textContent, 'assertive');
  }

  async function render(): Promise<void> {
    module ??= await import('./challenges');
    const all = module.challenges();
    name.value = achievements.snapshot.playerName;
    selected ??= all.find(challenge => !achievements.isCompleted(challenge.id))?.id ?? all[0].id;
    list.replaceChildren(...all.map(challenge => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'app-button';
      button.setAttribute('aria-pressed', String(challenge.id === selected));
      const label = document.createElement('span');
      label.textContent = `${achievements.isCompleted(challenge.id) ? '✓ ' : ''}${challenge.title}`;
      const points = document.createElement('small');
      points.textContent = `${challenge.points}`;
      button.append(label, points);
      button.addEventListener('click', () => {
        selected = challenge.id;
        render();
      });
      item.append(button);
      return item;
    }));
    renderCurrent(all.find(challenge => challenge.id === selected)!);
    renderScore();
    renderBadges(all);
    renderLeaderboard();
  }

  return { render, hideMilestone: () => { milestone.hidden = true; } };
}
