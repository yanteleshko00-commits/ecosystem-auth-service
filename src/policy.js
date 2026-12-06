export const packages = Object.freeze({
  mini: Object.freeze({ priceRub: 99, credits: 5 }),
  pro: Object.freeze({ priceRub: 299, credits: 20 }),
  max: Object.freeze({ priceRub: 499, credits: 50 })
});

export function resolveUsageBucket({ freeRequestsUsed, paidCredits, unmetered = false }) {
  if (unmetered) return 'subscription';
  if (Number.isInteger(freeRequestsUsed) && freeRequestsUsed < 3) return 'free';
  if (Number.isInteger(paidCredits) && paidCredits > 0) return 'paid';
  return null;
}

export function accountUsage(user) {
  const total = BigInt(user.paid_credits) + BigInt(user.bonus_generations ?? 0);
  const credits = Number(total);
  return {
    freeRequestsUsed: user.free_requests_used,
    freeRequestsRemaining: Math.max(0, 3 - user.free_requests_used),
    paidCredits: Number.isSafeInteger(credits) ? credits : total.toString(),
    unlimitedGenerations: user.unlimited_generations === true
  };
}

export const subscriptionLimits=Object.freeze({requestsPerHour:30,concurrent:4});
export const productNames=Object.freeze(['chat','game','image','text','math','project','argosha']);
export function subscriptionStatus(until,now=Date.now()){
 const timestamp=until?new Date(until).getTime():NaN;
 return {active:Number.isFinite(timestamp)&&timestamp>now,expiresAt:Number.isFinite(timestamp)?new Date(timestamp).toISOString():null,limits:subscriptionLimits};
}
export function reservationLimit({hourly,active}){
 return active>=subscriptionLimits.concurrent?'concurrency_limit':hourly>=subscriptionLimits.requestsPerHour?'account_rate_limited':null;
}
