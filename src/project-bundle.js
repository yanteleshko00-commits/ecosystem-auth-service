// Bundle pricing: all nine credits are charged together, never partially.
export const PROJECT_BUNDLE_COST=9;
export function projectBundleDebit(row){
 if(row.unlimited_generations||row.subscribed)return {free:0,bonus:0,paid:0,unmetered:true,missing:0};
 const free=Math.min(PROJECT_BUNDLE_COST,Math.max(0,3-Number(row.free_requests_used)));
 const remaining=PROJECT_BUNDLE_COST-free;
 const bonus=Number(BigInt(row.bonus_generations??0)>BigInt(remaining)?BigInt(remaining):BigInt(row.bonus_generations??0));
 const paid=Math.min(remaining-bonus,Math.max(0,Number(row.paid_credits)));
 return {free,bonus,paid,unmetered:false,missing:PROJECT_BUNDLE_COST-free-bonus-paid};
}
