import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'
import App from './App.tsx'
import AdminBooks from './AdminBooks.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* browserrouter lets us handle multiple client-side routes */}
    <BrowserRouter>
      <Routes>
        {/* main storefront page */}
        <Route path="/" element={<App />} />
        {/* admin page for add/edit/delete books */}
        <Route path="/adminbooks" element={<AdminBooks />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
