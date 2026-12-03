// @vitest-environment happy-dom
import React,{act,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {describe,it,expect} from 'vitest'
import GymKeypad from './GymKeypad.jsx'
import { NumberField } from './ui.jsx'
globalThis.IS_REACT_ACT_ENVIRONMENT=true
describe('Gym keypad',()=>{
 it('enters a value into the React NumberField and can be dismissed',()=>{
  const host=document.createElement('div');document.body.appendChild(host);const root=createRoot(host)
  function Test(){const [v,setV]=useState(40);return <><NumberField value={v} onChange={setV} decimal data-gym-keypad="true" data-gym-decimal="true"/><div id="result">{v}</div><GymKeypad/></>}
  act(()=>root.render(<Test/>))
  const field=host.querySelector('input')
  act(()=>{field.focus();field.setSelectionRange(0,field.value.length)})
  const button=text=>[...document.querySelectorAll('.gym-keypad button')].find(x=>x.textContent===text)
  act(()=>button('5').click());act(()=>button('0').click())
  expect(host.querySelector('#result').textContent).toBe('50')
  act(()=>button('⌄').click())
  expect(document.querySelector('.gym-keypad')).toBeNull()
  act(()=>root.unmount());host.remove()
 })
})
