// The «+» of the bottom bar opens the wizard over the tabs (see _layout);
// this screen is only reached by the address /create, and sends on to it.
import { Redirect } from 'expo-router';

export default function Create() {
  return <Redirect href="/new-game" />;
}
