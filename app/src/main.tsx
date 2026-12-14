import { createRoot } from 'react-dom/client'
import App from './App'
import { load } from './persistence'
import './style.css'

const root = createRoot(document.getElementById('root')!)
load().then(data => root.render(<App initial={data} />)).catch(error => {
  console.error(error)
  root.render(<main className="load-failed"><h1>Unable to open your ponds</h1>
    <p>Your saved data hasn’t been changed.</p>
    <button className="secondary" onClick={() => location.reload()}>Try again</button>
    <button className="primary" onClick={() => window.close()}>Close</button></main>)
})
