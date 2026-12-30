import React, { useReducer } from 'react';
import FrenziesRpsGameScreen from '../../../screens/Frenzies/FrenziesRpsGameScreen';
import { initialState, reduce, type PreviewMatch } from './model';
import { Rematch, StakeSummary } from './RpsRematch';

// Standalone review entry only. All opponents and funds are local examples.
const example: PreviewMatch = {
  id: 'review', game: 'rps', mode: 'live', opponent: 'Maya', stake: 500, status: 'playing',
};

export default function RpsReview({ onBack }: { onBack: () => void }) {
  const [state, dispatch] = useReducer(reduce, undefined, () =>
    reduce({ ...initialState(), available: example.stake, matches: [] }, { type: 'begin', match: example }));
  const match = state.matches[0];
  const terms = { match, balance: state.available };
  return <FrenziesRpsGameScreen key={match.id} onBack={onBack} simulation={{
    name: match.opponent,
    summary: <StakeSummary {...terms} />,
    onResult: (outcome, player, other) => dispatch({ type: 'finish', outcome, player: player ?? undefined, other, id: match.id }),
    replay: <Rematch {...terms} onAdd={() => dispatch({ type: 'refill', wallet: true })}
      onConfirm={() => dispatch({ type: 'begin', match: { ...example, id: 'review-' + state.matches.length } })} />,
  }} />;
}
