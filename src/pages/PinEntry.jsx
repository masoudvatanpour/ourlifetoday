import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { getKids } from '../lib/storage';
import { useAuth } from '../lib/AuthContext';
import { getTheme } from '../lib/themes';
import PinScreen from '../components/PinScreen';

export default function PinEntry() {
  const { kidId } = useParams();
  const navigate = useNavigate();
  const { loginKid } = useAuth();
  const kid = getKids().find((k) => k.id === kidId);
  const theme = kid ? getTheme(kid.color) : getTheme('purple');

  if (!kid) return <Navigate to="/" replace />;

  const handleSubmit = (pin) => {
    if (loginKid(kidId, pin)) {
      navigate('/today');
      return true;
    }
    return false;
  };

  return (
    <PinScreen title={kid.name} avatar={kid.avatar} prompt="Enter your secret PIN" theme={theme} onSubmit={handleSubmit} />
  );
}
