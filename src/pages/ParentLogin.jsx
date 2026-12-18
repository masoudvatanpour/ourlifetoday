import { getSettings } from '../lib/storage';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import PinScreen from '../components/PinScreen';

export default function ParentLogin() {
  const navigate = useNavigate();
  const { loginParent } = useAuth();

  const handleSubmit = (pin) => {
    if (loginParent(pin)) {
      navigate('/parent');
      return true;
    }
    return false;
  };

  return (
    <PinScreen onSubmit={handleSubmit}>
      {getSettings().parentPin === '0000' && <small>First time? Use 0000, then change your PIN on the parent dashboard.</small>}
    </PinScreen>
  );
}
