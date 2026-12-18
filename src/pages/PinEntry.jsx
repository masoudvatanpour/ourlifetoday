import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { getKids } from '../lib/storage';
import { useAuth } from '../lib/AuthContext';
import PinScreen from '../components/PinScreen';

export default function PinEntry() {
  const { kidId } = useParams();
  const navigate = useNavigate();
  const { loginKid } = useAuth();
  const kid = getKids().find((k) => k.id === kidId);

  if (!kid) return <Navigate to="/goals" replace />;

  const handleSubmit = (pin) => {
    if (loginKid(kidId, pin)) {
      navigate('/today');
      return true;
    }
    return false;
  };

  return <PinScreen kid={kid} onSubmit={handleSubmit} />;
}
