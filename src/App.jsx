import './App.css'
import { Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import MobileNav from './components/MobileNav'
import Home from './pages/Home'
import Search from './pages/Search'
import Header from './components/Header'
import MovieDetails from './pages/MovieDetails'
import PersonDetails from './pages/PersonDetails'
import Groups from './pages/Groups'
import GroupDetail from './pages/GroupDetail'
import BrowseGroups from './pages/BrowseGroups'
import Test from './pages/Test'
import ProtectedRoute from './components/ProtectedRoute'
import AuthOverlay from './components/AuthOverlay'
import Lists from './pages/Lists'
import ListDetail from './pages/ListDetail'
import Profile from './pages/Profile'
import MyReviews from './pages/MyReviews'
import Settings from './pages/Settings'
import CreateSuggestionPage from './pages/CreateSuggestionPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import { useState } from 'react'

function App() {
  const [authOpen, setAuthOpen] = useState(false)

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-[#FAF7F5] text-[#1C1819] dark:bg-[#0F0D0E] dark:text-[#F5F1EE]">
      <Sidebar onOpenAuth={() => setAuthOpen(true)} />
      <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
        <Header />
        {/* Mobiilissa alareunaan tilaa kiinteälle MobileNavilla (~4rem + safe area) */}
        <main className="p-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-6">
          {/* Routes */}
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/movie/:id" element={<MovieDetails />} />
            <Route path="/person/:id" element={<PersonDetails />} />
            <Route path="/groups" element={<Groups />} />
            <Route
              path="/groups/:id/suggestions/new"
              element={
                <ProtectedRoute>
                  <CreateSuggestionPage />
                </ProtectedRoute>
              }
            />
            <Route path="/groups/:id" element={<GroupDetail />} />
            <Route path="/groups/browse" element={<BrowseGroups />} />
            <Route path="/lists" element={<Lists />} />
            <Route path="/lists/:id" element={<ListDetail />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/:id" element={<Profile />} />
            <Route path="/reviews" element={<MyReviews />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/test"
              element={
                <ProtectedRoute>
                  <Test />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>
      </div>
      <MobileNav onOpenAuth={() => setAuthOpen(true)} />
      {authOpen && <AuthOverlay onClose={() => setAuthOpen(false)} />}
    </div>
  )
}

export default App
