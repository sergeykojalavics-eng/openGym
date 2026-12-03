import { describe,it,expect } from 'vitest'
import { progressGymRows, completedOn, gymGroup, matchingCooldown, gymStepLimit } from './gym-personal.js'
import { buildSessionEntries } from './session-start.js'
import { gymTemplates } from './gym-templates.js'
import { isWarmupRow } from './workout-model.js'
import { sessionVolume, effectiveRoutineIds } from './history.js'
const cfg={id:'0025',sets:3,reps:10,repsMin:8,weight:0,prog:'off',mode:'reps'}
const row=(w,r,rir,done=true)=>({w,r,rir,done})
const warm={...row(20,10,2),warmup:true,phase:'warmup'}
const entries=[warm,row(40,10,2),row(45,9,2),row(50,10,0)]
const upcoming=[{...warm,done:false},...entries.slice(1).map(s=>({...s,done:false,rir:undefined}))]
describe('personal V0.5 progression',()=>{
 it('changes only the qualified working row, restarting at the low rep target',()=>{
  const sets=progressGymRows(upcoming,{sets:entries},cfg,2.5)
  expect(sets.map(s=>s.w)).toEqual([20,42.5,45,50])
  expect(sets.map(s=>s.r)).toEqual([10,8,9,10])
  expect(sets[0]).toBe(upcoming[0])
 })
 it('does not progress missing RIR, failure, unfinished or incompatible sets',()=>{
  const rows=entries.slice(1).map((s,i)=>({...s,rir:i===0?undefined:i===1?0:2,done:i!==2}))
  expect(progressGymRows(upcoming,{sets:rows},cfg,2.5).map(s=>s.w)).toEqual([20,40,45,50])
  expect(progressGymRows(upcoming,{sets:rows.slice(0,2)},cfg,2.5)).toEqual(upcoming)
 })
 it('respects equipment inventory and independent pyramid rep targets',()=>{
  const sets=progressGymRows(upcoming,{sets:[row(40,12,2),row(45,9,2),row(50,6,1)]},{...cfg,pyramid:[12,10,6]},2.5,[40,42.5,45,50,55])
  expect(sets.map(s=>s.w)).toEqual([20,42.5,45,50])
 })
 it('uses the routine-specific history when a session actually begins',()=>{
  const r={id:'gym-fullbody-A',name:'Full Body A',ex:[cfg],gymProgression:true}
  const st={unit:'kg',workouts:[{d:'2026-01-01',routineIds:[r.id],entries:[{id:cfg.id,rid:r.id,target:cfg,sets:entries}]}],routines:[r],exWeights:{}}
  const built=buildSessionEntries(st,r)[0]
  expect(built.sets.filter(s=>!isWarmupRow(s)).map(s=>s.w)).toEqual([42.5,45,50])
  expect(built.target.gymProgression).toBe(true)
  expect(gymStepLimit(cfg,'kg')).toBe(2.5)
 })
 it('counts workout warmups in volume only when the preference is on',()=>{
  const w={entries:[{id:cfg.id,target:cfg,sets:[warm,row(40,10,2)]}]}
  expect(sessionVolume(w,{volumeWarmups:true})).toBe(600)
  expect(sessionVolume(w,{volumeWarmups:false})).toBe(400)
 })
 it('allows several per-date routines and never changes the recurring schedule',()=>{
  const st={routines:gymTemplates.routines,week:gymTemplates.week,dayPlan:{'2026-01-03':['gym-morning','gym-fullbody-A','gym-cool-A','gym-evening']}}
  expect(effectiveRoutineIds(st,'2026-01-03')).toEqual(st.dayPlan['2026-01-03'])
  expect(effectiveRoutineIds(st,'2026-01-10')).toEqual(['gym-morning','gym-evening'])
 })
 it('templates preserve all routines and group the matching cooldown with the strength session',()=>{
  const rs=gymTemplates.routines
  expect(rs.map(r=>r.ex.length)).toEqual([8,9,7,6,6,6,6,5])
  expect(gymGroup(rs[0])).toBe('Full Body')
  expect(matchingCooldown(rs[0],rs).id).toBe('gym-cool-A')
  expect(completedOn([{d:'2026-01-01',routineIds:[rs[0].id]}],'2026-01-01',rs[0].id)).toBe(true)
  expect(completedOn([],'2026-01-01',rs[0].id)).toBe(false)
 })
})
