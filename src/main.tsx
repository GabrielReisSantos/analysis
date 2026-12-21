import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './styles/base.css'
import './styles/views.css'
import './styles/investigation.css'
createRoot(document.getElementById('root')!).render(<App />)
