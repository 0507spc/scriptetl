import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { AuthProvider } from './lib/AuthProvider'
import { ThemeProvider } from './lib/theme'
import { EditorPage } from './features/editor/EditorPage'
import { HomePage } from './features/home/HomePage'
import { SharedPage } from './features/shared/SharedPage'

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/editor/:projectId" element={<EditorPage />} />
            <Route path="/editor" element={<EditorPage />} />
            <Route path="/shared/:token" element={<SharedPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
