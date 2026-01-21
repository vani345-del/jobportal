import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        {/* Placeholder routes for other links in the navbar */}
        <Route path="/features" element={<Home />} />
        <Route path="/pricing" element={<Home />} />
        <Route path="/about" element={<Home />} />
        <Route path="/blog" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Signup />} />
        <Route path="/ats-check" element={<Home />} />
        <Route path="/consultation" element={<Home />} />
      </Routes>
    </BrowserRouter>
  )
}
