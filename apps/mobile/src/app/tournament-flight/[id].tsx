// A flight's card over the whole phone, with no bottom bar: where a
// tournament's score entry (10) opens it, so that «back» leads to the hole
// being entered. The screen itself is src/play/flight-screen.
import FlightScreen from '../../play/flight-screen';

export default function FlightOverAll() {
  return <FlightScreen toEdge />;
}
