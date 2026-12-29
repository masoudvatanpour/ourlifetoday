import {memberToken,identity,inspectSchedule,reservations,transport,execute,day,safeReason} from './member.js';
import {reservationHandler} from './executor.js';

// Select the adapter server-side only. Each provider needs its own scoped control and secrets.
export function handler({env,authorize,control,credential,reference,send=fetch}){
  return reservationHandler({env,authorize,control,credential,provider:{
    validate:identity,day,safeReason,
    settings(env){
      const norm=v=>typeof v==='string'?v.trim().replace(/^["']+|["']+$/g,'').trim().toLowerCase():undefined;
      const permission=norm(env('PUSHPRESS_PERMISSION'));
      return {permission,credential:memberToken(env('PUSHPRESS_JWT')),
        writes:permission==='reserve'&&norm(env('PUSHPRESS_POLICY_CONFIRMED'))==='yes'};
    },
    open(token,who){
      const api=Object.assign(transport(token,send),{reference});
      return {
        count:api.count,
        execute:(job,fence)=>execute(api,who,job,fence),
        async schedule(date){
          const {me,gym,sessions,gymId}=await inspectSchedule(api,who,date);
          return {
            name:[me.firstName,me.lastName].filter(v=>typeof v==='string').join(' '),gym,
            classes:sessions.map(x=>({start:x.start,spots:Number.isInteger(x.spots)?x.spots:null,coach:typeof x.coach==='string'?x.coach:null})),
            async bookings(){
              const mine=await reservations(api,me,date,gymId,sessions);
              return mine.map(x=>({start:x.reservationStart,status:x.waitlisted?'waitlisted':'booked',
                crossfit:sessions.some(s=>s.id===x.calendarItemUuid)}));
            }
          };
        }
      };
    }
  }});
}
