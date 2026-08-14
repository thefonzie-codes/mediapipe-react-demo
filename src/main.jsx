import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { MediaPipeDemo } from './components/MediaPipeDemo.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MediaPipeDemo />
  </StrictMode>,
)
