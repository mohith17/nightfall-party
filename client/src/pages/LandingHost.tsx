import { Navigate, useSearchParams } from 'react-router-dom';
import { SafeBoundary } from '../ui/primitives/SafeBoundary';
import { HomePage } from './HomePage';
import { StartingPage } from './StartingPage';

export function LandingHost() {
  const [searchParams] = useSearchParams();
  const inviteCode = searchParams.get('room');

  // Preserve 1-tap invite links (e.g. /?room=ABCD) by jumping straight to the Group join card
  if (inviteCode) {
    const clean = inviteCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
    return <Navigate to={clean ? `/group?room=${clean}` : '/group'} replace />;
  }

  // Plug-and-play slot: swap StartingPage with your custom AI landing page later;
  // SafeBoundary auto-reverts to HomePage if an experiment ever crashes
  return (
    <SafeBoundary name="Landing:StartingPage" fallback={<HomePage />}>
      <StartingPage />
    </SafeBoundary>
  );
}