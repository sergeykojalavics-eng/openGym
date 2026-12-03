// @vitest-environment happy-dom
import React,{act} from 'react'
import {createRoot} from 'react-dom/client'
import {describe,it,expect,vi} from 'vitest'
import {useStore} from './store/useStore.js'
import {useUI} from './store/useUI.js'
import {dayOverrideSheet} from './sheets.jsx'
import {todayISO} from './lib/format.js'
import {effectiveRoutineIds} from './lib/history.js'
vi.mock('./lib/demo.js',async orig=>({...await orig(),DEMO:true}))
globalThis.IS_REACT_ACT_ENVIRONMENT=true
describe('Personal per-date plan',()=>{
 it('adds a strength routine without dropping morning and evening mobility',()=>{
  const date=todayISO()
  const routines=['Morning','A','Evening'].map(name=>({id:name,name,ex:[{id:'0025'}]}))
  useStore.setState(s=>({S:{...s.S,routines,week:{[new Date().getDay()]:['Morning','Evening']},dayPlan:{},workouts:[],queue:null,active:null},user:null}))
  useUI.setState({sheets:[]})
  dayOverrideSheet(date)
  const sheet=useUI.getState().sheets.at(-1),host=document.createElement('div')
  document.body.appendChild(host);const root=createRoot(host)
  act(()=>root.render(sheet.render(()=>{})))
  act(()=>[...host.querySelectorAll('.item')].find(x=>x.querySelector('.tt')?.textContent==='A').click())
  act(()=>[...host.querySelectorAll('button')].find(x=>x.textContent.includes('Сохранить план')).click())
  expect(effectiveRoutineIds(useStore.getState().S,date)).toEqual(['Morning','Evening','A'])
  act(()=>root.unmount());host.remove()
 })
})
