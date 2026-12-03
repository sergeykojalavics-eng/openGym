import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

// Only workout-set inputs opt in. Other screens retain their normal platform keyboard.
const selector = 'input[data-gym-keypad="true"]'
export default function GymKeypad() {
  const [field,setField] = useState(null)
  useEffect(()=>{
    const focused = e => {
      if(e.target.matches?.(selector)) setField(e.target)
      else setField(null)
    }
    const blurred = e => { if(e.target.matches?.(selector)) setField(null) }
    document.addEventListener('focusin',focused)
    document.addEventListener('focusout',blurred)
    return ()=>{document.removeEventListener('focusin',focused);document.removeEventListener('focusout',blurred)}
  },[])
  useEffect(()=>{
    if(!field) return
    document.body.classList.add('gym-keypad-open')
    const raf=requestAnimationFrame(()=>field.scrollIntoView?.({block:'center',behavior:'smooth'}))
    return ()=>{cancelAnimationFrame(raf);document.body.classList.remove('gym-keypad-open')}
  },[field])
  if(!field || !field.isConnected) return null
  const hide=()=>{field.blur();setField(null)}
  const next=()=>{
    const fields=[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length && !el.disabled && !el.closest('.under'))
    const subsequent=fields[fields.indexOf(field)+1]
    if(subsequent && subsequent!==field)subsequent.focus()
    else hide()
  }
  const key=k=>{
    if(!field.isConnected)return hide()
    const old=field.value
    let a=field.selectionStart??old.length,b=field.selectionEnd??a
    if(k===',' && field.dataset.gymDecimal!=='true') return
    if(k==='⌫' && a===b)a=Math.max(0,a-1)
    const ins=k==='⌫'?'':k
    const value=old.slice(0,a)+ins+old.slice(b)
    if((value.match(/[,.]/g)||[]).length>1)return
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,value)
    field.dispatchEvent(new Event('input',{bubbles:true}))
    field.setSelectionRange(a+ins.length,a+ins.length)
  }
  return createPortal(<div className="gym-keypad" role="group" aria-label="Цифровая клавиатура GYM" onPointerDown={e=>e.preventDefault()}>
    <div className="gym-keypad-top"><button onClick={hide} aria-label="Скрыть клавиатуру">⌄</button><button onClick={next}>ДАЛЕЕ ›</button></div>
    <div className="gym-keypad-grid">{['1','2','3','4','5','6','7','8','9',',','0','⌫'].map(k=><button key={k} onClick={()=>key(k)} disabled={k===','&&field.dataset.gymDecimal!=='true'} aria-label={k==='⌫'?'Удалить символ':k}>{k}</button>)}</div>
  </div>,document.body)
}
