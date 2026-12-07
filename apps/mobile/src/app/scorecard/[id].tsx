// 12 · Scorecard over the whole phone, with no bottom bar: where score entry
// (09) opens it, so that «back» leads to the hole being entered. The screen
// itself is src/play/scorecard-screen.
import ScorecardScreen from '../../play/scorecard-screen';

export default function ScorecardOverAll() {
  return <ScorecardScreen toEdge />;
}
