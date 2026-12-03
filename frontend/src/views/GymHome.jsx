import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { todayISO, isoOf, exerciseNameText, uid } from '../lib/format.js'
import { effectiveRoutines, modeOf } from '../lib/history.js'
import { exOr, registerCustom } from '../lib/exercises.js'
import { dayOverrideSheet, startFlow, confirmSheet, workoutDetailSheet } from '../sheets.jsx'
import { isPyramid, pyramidLabel } from '../lib/pyramid.js'
import { gymGroup, gymCooldown, gymLabel, gymProgressionOn, gymRoutineLetter, matchingCooldown, completedOn } from '../lib/gym-personal.js'
import { gymTemplates } from '../lib/gym-templates.js'
import { cleanFolder } from '../lib/routine-folders.js'
import './gym-personal.css'

const shift = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate()+n); return isoOf(d) }
const fmt = iso => new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' })
const weekDays = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
const description = cfg => {
  const count = cfg.sets || 1
  if (modeOf(cfg) === 'time') return count + ' × ' + (cfg.sec || 0) + ' сек' + (cfg.side ? ' / сторона' : '')
  if (modeOf(cfg) === 'cardio') return (cfg.min || 0) + ' мин'
  if (modeOf(cfg) === 'distance') return count + ' × ' + (cfg.m || 0) + ' м'
  return isPyramid(cfg) ? pyramidLabel(cfg.pyramid) : count + ' × ' + (cfg.repsMin && cfg.repsMin !== cfg.reps ? cfg.repsMin + '–' + cfg.reps : cfg.reps || '—')
}

function Calendar({ selected, onSelect, routines, workouts }) {
  const [anchor, setAnchor] = useState(selected)
  const strip = useRef(null)
  const dates = useMemo(() => Array.from({length: 77}, (_,i) => shift(anchor, i-35)), [anchor])
  useEffect(() => {
    const el = strip.current
    if (el) el.scrollLeft = Math.max(0, dates.indexOf(selected)-3) * el.clientWidth/7
  }, [anchor])
  return <>
    <div className="gym-date-controls">
      <button onClick={() => { const d=shift(selected,-7); setAnchor(d); onSelect(d) }} aria-label="Предыдущая неделя">‹</button>
      <label>{fmt(selected)}<input type="date" aria-label="Выбрать дату" value={selected} onChange={e => { if(e.target.value) {setAnchor(e.target.value);onSelect(e.target.value)} }} /></label>
      <button onClick={() => { const d=shift(selected,7);setAnchor(d);onSelect(d) }} aria-label="Следующая неделя">›</button>
    </div>
    <div className="gym-calendar" ref={strip}>
      {dates.map(iso => { const done = routines.filter(r => completedOn(workouts,iso,r.id)); return <button key={iso} className={(selected===iso?'selected ':'')+(done.length?'completed':'')} onClick={()=>onSelect(iso)} aria-pressed={selected===iso}>
        <small>{weekDays[new Date(iso+'T12:00:00').getDay()]}</small><strong>{iso.slice(8)}</strong><span className="gym-dot"/><small>{done.length ? done.map(r=>gymRoutineLetter(r)||'✓').join('·') : '—'}</small>
      </button> })}
    </div>
    <button className="gym-link" onClick={()=>{setAnchor(todayISO());onSelect(todayISO())}}>Сегодня</button>
  </>
}

export default function GymHome({ original }) {
  const S=useStore(s=>s.S), update=useStore(s=>s.update), nav=useNavigate()
  const [group,setGroup]=useState(null), [date,setDate]=useState(todayISO), [picked,setPicked]=useState(null)
  const [creating,setCreating]=useState(false), [name,setName]=useState(''), [showOld,setShowOld]=useState(false)
  const groups = useMemo(() => {
    const result = new Map()
    for (const r of S.routines) { const g=gymGroup(r); if(!result.has(g))result.set(g,[]);result.get(g).push(r) }
    return result
  },[S.routines])
  const routines=groups.get(group)||[]
  const regular=routines.filter(r=>!gymCooldown(r))
  const planned=effectiveRoutines(S,date)
  const selected=regular.find(r=>r.id===picked)||regular.find(r=>planned.some(p=>p.id===r.id))||regular[0]||routines[0]
  const cool=selected && matchingCooldown(selected,routines)
  const completed=id=>completedOn(S.workouts,date,id)
  const start=r=>{
    if(S.active){nav('/workout');return}
    if(date!==todayISO()) { dayOverrideSheet(date);return }
    if(!r.ex.length){nav('/plan/r/'+r.id);return}
    startFlow([r.id])
  }
  const install=()=>confirmSheet({ title:'Добавить программу GYM?', message:'Добавятся только недостающие шаблоны. История, текущие программы и расписание не будут заменены.', confirmText:'Добавить', onConfirm:()=>{
    update(s=>{
      const existing=new Set(s.routines.map(r=>r.id))
      const add=gymTemplates.routines.filter(r=>!existing.has(r.id))
      s.routines.push(...structuredClone(add))
      s.customEx.push(...structuredClone(gymTemplates.customEx.filter(c=>!s.customEx.some(e=>e.id===c.id))))
      // An existing plan stays intact; schedule the templates only on an empty profile.
      if(!existing.size && !Object.values(s.week).some(v=>[].concat(v||[]).length)) s.week=structuredClone(gymTemplates.week)
    })
    registerCustom(useStore.getState().S.customEx)
    setGroup('Full Body');setPicked(null)
  }})
  const create=e=>{
    e.preventDefault();const g=cleanFolder(name)
    if(!g||[...groups.keys()].some(x=>x.toLowerCase()===g.toLowerCase()))return
    const entries=['A','B','C'].map(letter=>({id:uid(),name:letter,folder:g,emoji:'figureStrength',ex:[],gymProgression:true}))
    update(s=>s.routines.push(...entries));setGroup(g);setPicked(entries[0].id);setCreating(false);setName('')
  }
  const startButton=r=><button className="gym-primary" onClick={()=>start(r)}>{S.active?'Продолжить тренировку':date!==todayISO()?'План / запись на эту дату':!r.ex.length?'Добавить упражнения':completed(r.id)?'Начать ещё раз':'Начать тренировку'}</button>
  if(showOld) return <><button className="gym-link" onClick={()=>setShowOld(false)}>‹ Вернуться к GYM</button>{original}</>
  return <section className="gym-home">
    <header className="gym-head"><div><small>ТВОИ ПРОГРАММЫ</small><h1>{group||'Группы тренировок'}</h1></div><span className="gym-version">V0.5</span></header>
    {S.active && <button className="gym-primary" onClick={()=>nav('/workout')}>▶ Незавершённая тренировка</button>}
    {!group || !groups.has(group) ? <>
      <div className="gym-groups">{[...groups].map(([g,rs])=><button className="gym-group" key={g} onClick={()=>{setGroup(g);setPicked(null);setDate(todayISO())}}>
        <span className="gym-group-icon">{g==='Мобильность'?'↗':'▥'}</span><span><strong>{g}</strong><small>{rs.filter(r=>!gymCooldown(r)).map(r=>gymRoutineLetter(r)||gymLabel(r)).join(' · ')} · {rs.reduce((n,r)=>n+r.ex.length,0)} упр.</small></span><b>›</b>
      </button>)}</div>
      {!gymTemplates.routines.every(r=>S.routines.some(x=>x.id===r.id))&&<button className="gym-secondary" onClick={install}>＋ Добавить программу GYM (A/B/C, заминка, мобильность)</button>}
      {creating?<form className="gym-create" onSubmit={create}><input aria-label="Название группы" placeholder="Название группы" maxLength={40} value={name} onChange={e=>setName(e.target.value)} autoFocus/><button className="gym-primary" type="submit" disabled={!cleanFolder(name)||[...groups.keys()].some(g=>g.toLowerCase()===cleanFolder(name).toLowerCase())}>Создать A / B / C</button><button type="button" className="gym-link" onClick={()=>setCreating(false)}>Отмена</button></form>:<button className="gym-primary" onClick={()=>setCreating(true)}>＋ Создать группу</button>}
      <div className="gym-today"><h2>Сегодня</h2>{effectiveRoutines(S,todayISO()).map(r=><button className="gym-small-row" key={r.id} onClick={()=>{setGroup(gymGroup(r));setPicked(gymCooldown(r)?null:r.id);setDate(todayISO())}}>{gymLabel(r)}<span>{completedOn(S.workouts,todayISO(),r.id)?'✓':'›'}</span></button>)}<button className="gym-link" onClick={()=>dayOverrideSheet(todayISO())}>Изменить план дня</button></div>
      <button className="gym-link" onClick={()=>nav('/plan')}>Редактор программ и расписание ›</button><button className="gym-link" onClick={()=>setShowOld(true)}>Обычный обзор openGym ›</button>
    </>:<>
      <button className="gym-link" onClick={()=>{setGroup(null);setPicked(null)}}>‹ Все группы</button>
      <Calendar key={group} selected={date} onSelect={d=>{setDate(d);setPicked(null)}} routines={regular.length?regular:routines} workouts={S.workouts}/>
      <div className="gym-pills">{(regular.length?regular:routines).map(r=><button key={r.id} aria-pressed={selected?.id===r.id} className={selected?.id===r.id?'selected':''} onClick={()=>setPicked(r.id)}>{gymRoutineLetter(r)||gymLabel(r)}{completed(r.id)?' ✓':''}</button>)}</div>
      {selected && <>
        <div className="gym-title"><div><h2>{gymLabel(selected)}</h2><small>{selected.ex.length} упражнений · {completed(selected.id)?'Выполнено':planned.some(r=>r.id===selected.id)?'Запланировано':'Не в плане дня'}</small></div><button className="gym-link" onClick={()=>nav('/plan/r/'+selected.id)}>Редактировать</button></div>
        <div className="gym-ex-list">{selected.ex.map((cfg,i)=><div className="gym-ex" key={i}><span className="gym-index">{i+1}</span><div><strong>{exerciseNameText(exOr(cfg.id))}</strong><small>{description(cfg)}{cfg.warmupSets?' · разминка '+cfg.warmupSets:''}</small>{cfg.note&&<small>{cfg.note}</small>}</div></div>)}</div>
        {startButton(selected)}
        {completed(selected.id)&&S.workouts.filter(w=>w.d===date&&(w.routineIds||[w.routineId]).includes(selected.id)).map((w,i)=><button key={w.id||i} className="gym-secondary" onClick={()=>workoutDetailSheet(w)}>✓ Посмотреть запись {i+1}</button>)}
        {cool&&<section className="gym-cool"><div className="gym-title"><div><h2>{gymLabel(cool)}</h2><small>{cool.ex.length} упражнений{completed(cool.id)?' · Выполнено':''}</small></div><button className="gym-link" onClick={()=>nav('/plan/r/'+cool.id)}>Редактировать</button></div><details><summary>Посмотреть упражнения</summary>{cool.ex.map((cfg,i)=><div className="gym-ex" key={i}><span className="gym-index">{i+1}</span><div><strong>{exerciseNameText(exOr(cfg.id))}</strong><small>{description(cfg)}</small></div></div>)}</details><button className="gym-secondary" onClick={()=>start(cool)}>{date===todayISO()?'Начать заминку отдельно':'План / запись заминки'}</button></section>}
        {!selected.excludeFromProgression&&!gymCooldown(selected)&&<label className="gym-check"><input type="checkbox" checked={gymProgressionOn(selected)} onChange={e=>update(s=>{const r=s.routines.find(r=>r.id===selected.id);if(r)r.gymProgression=e.target.checked})}/> Автопрогрессия GYM по подходам (RIR 1–2)</label>}
      </>}
      <button className="gym-secondary" onClick={()=>dayOverrideSheet(date)}>Календарь · запланировать / изменить день</button>
      <button className="gym-link" onClick={()=>nav('/plan')}>Управление группами и расписанием ›</button>
    </>}
    <footer><button className="gym-link" onClick={()=>nav('/history')}>История</button><button className="gym-link" onClick={()=>nav('/stats')}>Статистика</button><button className="gym-link" onClick={()=>nav('/settings')}>Настройки</button></footer>
  </section>
}
