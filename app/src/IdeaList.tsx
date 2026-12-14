import { useMemo, useState } from 'react'
import { ChevronRight, Plus, Search, X } from 'lucide-react'
import { colors, type Idea } from './model'
import { getBoardText, getGrowth } from './boardModel'
import Lotus from './Lotus'

const date = new Intl.DateTimeFormat(undefined, {month:'short', day:'numeric', year:'numeric'})
export default function IdeaList({ name, ideas, selected, open, plant, full }: {
  name: string; ideas: Idea[]; selected: string | null; open: (id: string) => void; plant: () => void; full: boolean
}) {
  const [query, setQuery] = useState('')
  const [color, setColor] = useState('')
  const [order, setOrder] = useState('updated')
  const palette = Array.from(new Set(ideas.map(i => i.color)))
  const activeColor = palette.includes(color) ? color : ''
  const filtered = useMemo(() => ideas.filter(i => (!activeColor || i.color === activeColor) &&
    (i.title+' '+getBoardText(i.items)).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b) => order === 'updated' ? b.updated - a.updated : a.title.localeCompare(b.title)),[ideas,activeColor,query,order])
  return <section className="list-screen">
    <div className="list-content">
      <div className="list-heading"><h1>{name}</h1><button className="primary" onClick={plant}><Plus size={18} />Plant an idea</button></div>
      <div className="search-group">
        <label><Search size={18} /><input id="find" type="search" aria-label="Search ideas" placeholder="Search titles and notes" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <select value={order} aria-label="Sort ideas" onChange={e => setOrder(e.target.value)}>
          <option value="updated">Last edited</option><option value="name">Title A–Z</option>
        </select>
      </div>
      <div className="filters">
        <button onClick={() => setColor('')} aria-pressed={!activeColor}>All colors</button>
        {palette.map(hex => {
          const title = colors.find(c => c[1] === hex)?.[0] ?? hex
          return <button key={hex} title={title} aria-label={'Filter by '+title} style={{ backgroundColor:hex }}
            aria-pressed={hex === color} onClick={() => setColor(color === hex ? '' : hex)} />
        })}
      </div>
      {filtered.map(i =>
        <button key={i.id} className="idea-row" aria-pressed={selected === i.id} onClick={() => open(i.id)}>
          <Lotus seed={i.id} color={i.color} stage={full ? 4 : getGrowth(i.items)} />
          <span className="idea-name"><strong>{i.title}</strong><span>{getBoardText(i.items) || (i.items.length ? 'Visual board' : 'Empty board')}</span></span>
          <span className="date">{date.format(i.updated)}</span><ChevronRight size={18} />
        </button>)}
      {filtered.length === 0 && <div className="empty-list">
        <Lotus stage={0} color={colors[0][1]} />
        <h2>{ideas.length ? 'No matching ideas' : 'No ideas yet'}</h2>
        {ideas.length ? <button className="secondary" onClick={() => { setQuery(''); setColor('') }}><X size={16} />Clear filters</button> :
          <p>Plant your first idea to start this pond.</p>}
      </div>}
    </div>
  </section>
}
