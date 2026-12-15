// A card in a tournament (07) — a player's, a team's or a pair's, to read —
// in the «Тоглох» tab's stack: over the tournament's page (06) or a flight's,
// with the bottom bar under it. The address names the tournament; whose card
// it is, the round and the reading come after it
// («/play/card/<tournament>?pid=<key>&round=2&net=1»). The screen itself is
// src/play/player-card-screen.
import PlayerCardScreen from '../../../../play/player-card-screen';

export default function CardInTab() {
  return <PlayerCardScreen />;
}
