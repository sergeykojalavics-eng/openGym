import { isWarmupRow, isSideSet, isDropSet, isClusterSet, isRestPauseSet, syncSideAggregate } from './workout-model.js'
import { EXIDX, isAssisted } from './exercises.js'
import { isBw, modeOf } from './history.js'
import { isPyramid, pyramidTargetAt } from './pyramid.js'

export const gymGroup = r => r.folder?.trim() || (String(r.id).startsWith('gym-fullbody-') || String(r.id).startsWith('gym-cool-') ? 'Full Body' : ['gym-morning','gym-evening'].includes(r.id) ? 'Мобильность' : 'Другие программы')
export const gymCooldown = r => /^gym-cool-/.test(r.id) || /^(cooldown|заминка)(?:\s|$)/i.test(r.name)
export const gymLabel = r => r.id === 'gym-morning' ? 'Утренняя мобильность' : r.id === 'gym-evening' ? 'Вечерняя мобильность' : /^gym-cool-/.test(r.id) ? 'Заминка ' + r.id.slice(-1) : r.name
export const gymProgressionOn = r => !!r && (r.gymProgression ?? /^gym-fullbody-/.test(r.id)) && !r.excludeFromProgression && !gymCooldown(r)
export const gymRoutineLetter = r => r.name.match(/\b([ABC])$/i)?.[1]?.toUpperCase() || ''
export const matchingCooldown = (r, routines) => {
  const letter = gymRoutineLetter(r)
  return letter ? routines.find(c => gymCooldown(c) && gymGroup(c) === gymGroup(r) && gymRoutineLetter(c) === letter) : null
}
export const completedOn = (workouts, iso, id) => workouts.some(w => w.d === iso && (w.routineIds || [w.routineId]).includes(id))

// A working row advances independently, only with an explicitly logged 1–2 RIR
// (or equivalent RPE 8–9). The tick is the user's confirmation of a completed set.
// No automatic promotion of bodyweight, assisted or intensifier rows. A unilateral
// work set advances only when both sides reached the target with logged RIR.
export function gymStepLimit(cfg, unit) {
  const legs = ['upper legs','lower legs','hips','glutes'].includes(EXIDX[cfg.id]?.bp)
  return unit==='lb' ? (legs?10:5) : (legs?5:2.5)
}

export function gymCanProgress(cfg) {
  return modeOf(cfg) === 'reps' && !isBw(cfg) && !isAssisted(cfg) && !cfg.intensifier && !cfg.backoffStep
}

export function progressGymRows(rows, last, cfg, step, owned = null) {
  if (!gymCanProgress(cfg) || !last || !(step > 0)) return rows
  const work = rows.filter(r => !isWarmupRow(r))
  const previous = (last.sets || []).filter(r => !isWarmupRow(r))
  // Legacy history can omit unfinished rows: don't shift a set's baseline to the wrong ordinal.
  if (previous.length !== work.length) return rows
  let i = 0
  return rows.map(row => {
    if (isWarmupRow(row)) return row
    const index = i++, prev = previous[index]
    const top = isPyramid(cfg) ? pyramidTargetAt(cfg.pyramid, index) : (cfg.repsMax || cfg.reps)
    const bottom = isPyramid(cfg) ? top : (cfg.repsMin || cfg.reps)
    if (!prev || !Number.isFinite(top) || top <= 0 || !prev.done || !(prev.w > 0) || isDropSet(prev) || isClusterSet(prev) || isRestPauseSet(prev)) return row
    // Keep an explicitly changed target (a newly edited pyramid) rather than silently overriding it.
    const oldTarget = last.planned || last.target
    const previousPlan = last.target?.pyramidWeight?.[index]
    const nextPlan = cfg.pyramidWeight?.[index]
    if (nextPlan > 0 && previousPlan !== nextPlan) return row
    if (!isPyramid(cfg) && cfg.weight > 0 && oldTarget?.weight !== cfg.weight) return row
    const qualifies = (p, max) => {
      const rir = p.rir != null ? Number(p.rir) : p.rpe != null ? 10 - Number(p.rpe) : null
      return p.done && p.w > 0 && rir != null && Number.isFinite(rir) && rir >= 1 && rir <= 2 && p.r >= max
    }
    const advance = (base, p, min, max, eligible) => {
      if (!(p.w > 0) || (Array.isArray(owned) && !owned.includes(p.w))) return base
      const candidate = Math.round((p.w + step) * 1000) / 1000
      const next = Array.isArray(owned) ? owned.find(w => w > p.w && w <= candidate + 1e-8) : candidate
      const up = eligible && next > p.w
      return { ...base, w: up ? next : p.w, r: up ? min : Math.max(min, Math.min(max, Number(p.r) || min)), weightOrigin: 'manual' }
    }
    if (isSideSet(prev) || isSideSet(row)) {
      if (!isSideSet(prev) || !isSideSet(row)) return row
      const min = Math.ceil(bottom/2), max = Math.ceil(top/2)
      const both = ['L','R'].every(side => qualifies(prev.sides[side],max))
      return syncSideAggregate({...row,sides:Object.fromEntries(['L','R'].map(side=>[side,advance(row.sides[side],prev.sides[side],min,max,both)]))})
    }
    return advance(row,prev,bottom,top,qualifies(prev,top))
  })
}
