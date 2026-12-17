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
    <PinScreen title="Parent Access" avatar="🔑" prompt="Enter your 4-digit PIN" onSubmit={handleSubmit}>
      {getSettings().parentPin === '0000' && (
        <p className="olt-fineprint">First time? Use 0000, then set a different PIN in Parent Dashboard.</p>
      )}
    </PinScreen>
  );
}
