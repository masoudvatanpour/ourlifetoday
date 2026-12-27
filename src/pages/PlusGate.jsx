import {Navigate} from 'react-router-dom';
import {sandbox,usePlan} from '../lib/plan';

export default function PlusGate({children}){
  const [plan,retry]=usePlan(sandbox);
  if(!sandbox)return children;
  if(!plan)return <p role="status">Checking your plan…</p>;
  if(plan.error)return <p role="alert">We couldn’t check your plan. <button onClick={retry}>Try again</button></p>;
  return plan.plus ? children : <Navigate to="/pricing?from=rentals" replace/>;
}
