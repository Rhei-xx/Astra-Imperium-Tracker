import { useEffect, useState } from 'react';
import type { GameState } from '../rules/types';
import { useStore, type Tab } from '../store/store';
import { Board } from './Board';
import { NewGame } from './NewGame';
import { ScoreView } from './ScoreView';

export function GameTab({ go }: { go: (t: Tab) => void }) {
  const game = useStore((s) => s.activeGame);
  const setGame = useStore((s) => s.setGame);
  const [scoring, setScoring] = useState(false);
  const update = (g: GameState) => setGame(g);

  useEffect(() => {
    if (game && (game.phase === 'scoring' || game.phase === 'lost')) setScoring(true);
    if (!game) setScoring(false);
  }, [game?.id, game?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Switching between setup, board and score should start at the top of the page.
  const view = !game ? 'new' : scoring ? 'score' : 'board';
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view, game?.id]);

  if (!game) return <NewGame goCampaign={() => go('campaign')} />;
  if (scoring)
    return (
      <ScoreView
        game={game}
        update={update}
        onBack={() => setScoring(false)}
        onSaved={(to) => go(to)}
      />
    );
  return <Board game={game} update={update} onScore={() => setScoring(true)} />;
}
