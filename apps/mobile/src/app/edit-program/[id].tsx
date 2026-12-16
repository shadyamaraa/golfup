// 16d · Засах — the form a coach changes one of their own programs with,
// over the whole phone, with no bottom bar, on top of the page it is opened
// from: the coach's desk, or the program's own page. The address names the
// program and nobody: it is looked for among the signed-in member's own,
// and one that is not there is said not to be found. The screen itself is
// src/coaching/program-form-screen.
import { useLocalSearchParams } from 'expo-router';
import ProgramFormScreen from '../../coaching/program-form-screen';

export default function EditProgramOverAll() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // An address with no program in it names none: the form then says so.
  return <ProgramFormScreen programId={typeof id === 'string' ? id : ''} />;
}
