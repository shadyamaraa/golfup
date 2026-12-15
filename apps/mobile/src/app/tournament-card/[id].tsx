// A player's card in a tournament over the whole phone, with no bottom bar:
// where a tournament's score entry (10) opens it — and the flight's card
// opened from there — so that «back» leads to where the member came from.
// The screen itself is src/play/player-card-screen.
import PlayerCardScreen from '../../play/player-card-screen';

export default function PlayerCardOverAll() {
  return <PlayerCardScreen toEdge />;
}
