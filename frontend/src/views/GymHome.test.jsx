// @vitest-environment happy-dom
import React,{ act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe,it,expect,vi,beforeEach,afterEach } from 'vitest'
import GymHome from './GymHome.jsx'
import { todayISO } from '../lib/format.js'
import { gymTemplates } from '../lib/gym-templates.js'
const m=vi.hoisted(()=>({S:null, nav:vi.fn(), start:vi.fn(), plan:vi.fn(), confirm:vi.fn(), detail:vi.fn()}))
vi.mock('react-router-dom',()=>({useNavigate:()=>m.nav}))
vi.mock('../store/useStore.js',()=>{
 const snapshot=()=>({S:m.S,update:fn=>{fn(m.S);m.S={...m.S,routines:[...m.S.routines]}}})
 const useStore=selector=>selector(snapshot());useStore.getState=snapshot
 return {useStore}
})
vi.mock('../sheets.jsx',()=>({startFlow:m.start,dayOverrideSheet:m.plan,confirmSheet:m.confirm,workoutDetailSheet:m.detail}))
globalThis.IS_REACT_ACT_ENVIRONMENT=true
let host,root
const click=text=>act(()=>[...host.querySelectorAll('button')].find(x=>x.textContent.includes(text)).click())
beforeEach(()=>{m.S={unit:'kg',routines:structuredClone(gymTemplates.routines),workouts:[],week:structuredClone(gymTemplates.week),dayPlan:{},customEx:[]};host=document.createElement('div');document.body.appendChild(host);root=createRoot(host);vi.clearAllMocks()})
afterEach(()=>{act(()=>root.unmount());host.remove()})
describe('GYM home',()=>{
 it('selects A without marking it complete, starts A, shows its six cooldown exercises',()=>{
  act(()=>root.render(<GymHome/>));click('Full Body');click('A')
  expect(host.querySelectorAll('.gym-ex-list .gym-ex')).toHaveLength(8)
  expect(host.querySelectorAll('.gym-cool .gym-ex')).toHaveLength(6)
  expect(host.querySelectorAll('.gym-calendar .completed')).toHaveLength(0)
  click('Начать тренировку')
  expect(m.start).toHaveBeenCalledWith(['gym-fullbody-A'])
 })
 it('shows history marks only on logged dates and routes date planning to the original sheet',()=>{
  m.S.workouts=[{d:todayISO(),routineIds:['gym-fullbody-A']}]
  act(()=>root.render(<GymHome/>));click('Full Body')
  expect(host.querySelectorAll('.gym-calendar .completed')).toHaveLength(1)
  click('Календарь · запланировать')
  expect(m.plan).toHaveBeenCalledWith(todayISO())
 })
 it('shows morning and evening separately',()=>{
  act(()=>root.render(<GymHome/>));click('Мобильность')
  expect(host.textContent).toContain('Утренняя мобильность')
  expect(host.textContent).toContain('Вечерняя мобильность')
 })
})
