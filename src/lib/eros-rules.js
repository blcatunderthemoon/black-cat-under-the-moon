export const initial = { title: 'Before Sight', limit: 20, applications: 0, selfie:false, activeDays:4, extension:3, inviteHours:24, closeAt: 0, minScore: 45, minAge: 23, maxAge: 40, days: 7, prompts: true, reveal: true, open: false, revision: 0 };

export function validRules(r,finalized=false) {
  return r && typeof r.title === 'string' && r.title.trim().length > 0 && r.title.length <= 50
    && Number.isInteger(r.limit) && r.limit >= 2 && r.limit <= (finalized ? 40 : 20) && r.limit % 2 === 0
    && Number.isInteger(r.applications) && (r.applications===0 || (r.applications >= r.limit && r.applications <= 200))
    && Number.isSafeInteger(r.closeAt) && r.closeAt>=0 && r.closeAt<=4102444800000
    && Number.isInteger(r.minScore) && r.minScore>=0 && r.minScore<=100
    && Number.isInteger(r.minAge) && Number.isInteger(r.maxAge)
    && r.minAge >= (finalized?18:initial.minAge) && r.minAge <= r.maxAge && r.maxAge <= (finalized?120:initial.maxAge)
    && typeof r.selfie==='boolean'
    && Number.isInteger(r.inviteHours) && r.inviteHours>=1 && r.inviteHours<=168
    && Number.isInteger(r.activeDays) && r.activeDays>=1 && r.activeDays<=r.days
    && Number.isInteger(r.extension) && r.extension>=0 && r.extension<=7
    && Number.isInteger(r.days) && r.days >= 1 && r.days <= 30
    && ['prompts','reveal','open'].every(k => typeof r[k] === 'boolean')
    && Number.isSafeInteger(r.revision) && r.revision >= 0;
}
