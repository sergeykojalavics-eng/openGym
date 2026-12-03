import {describe,it,expect,vi} from 'vitest'
import {buildSessionEntries} from './session-start.js'
import {isWarmupRow} from './workout-model.js'
import {sessionVolume,bestWeightForEntry} from './history.js'
vi.mock('./demo.js',async orig=>({...await orig(),DEMO:true}))
describe('Personal planned warmups',()=>{
 it('keeps saved planned warmups at their logged weight as the eligible work set progresses',()=>{
  const cfg={id:'0025',sets:2,reps:10,repsMin:8,weight:0,mode:'reps',prog:'off',warmupSets:1}
  const r={id:'gym-fullbody-A',name:'Full Body A',ex:[cfg]}
  const sets=[{w:20,r:8,done:true,warmup:true,phase:'warmup'}, {w:60,r:10,rir:2,done:true},{w:65,r:8,rir:1,done:true}]
  const st={unit:'kg',routines:[r],workouts:[{d:'2026-01-01',routineIds:[r.id],entries:[{id:cfg.id,rid:r.id,target:cfg,sets}]}],exWeights:{}}
  const next=buildSessionEntries(st,r)[0].sets
  expect(next.find(isWarmupRow).w).toBe(20)
  expect(next.filter(s=>!isWarmupRow(s)).map(s=>s.w)).toEqual([62.5,65])
  expect(next.every(s=>!s.done)).toBe(true)
 })
 it('counts completed warmups in displayed volume but never as best working load',()=>{
  const e={id:'0025',sets:[{w:100,r:3,done:true,warmup:true,phase:'warmup'},{w:60,r:10,done:true}]}
  expect(bestWeightForEntry(e)).toBe(60)
  expect(sessionVolume({entries:[e]},{volumeWarmups:true})).toBe(900)
 })
})
