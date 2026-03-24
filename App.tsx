import React, { useState, useEffect } from 'react'
import './App.css'
import IconGeneratorForm from './components/IconGeneratorForm'
import AdminDashboard from './components/AdminDashboard'

const App: React.FC = () => {
  // 管理画面はローカル環境(localhost)でのみ有効にする
  const isAdminAllowed = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  
  // 初回マウント時に確実にハッシュを判定して初期値にセットする
  const [isAdmin, setIsAdmin] = useState(() => isAdminAllowed && window.location.hash === '#admin');

  useEffect(() => {
    const checkHash = () => {
      setIsAdmin(isAdminAllowed && window.location.hash === '#admin');
    };
    window.addEventListener('hashchange', checkHash);
    
    return () => window.removeEventListener('hashchange', checkHash);
  }, [isAdminAllowed]);

  if (isAdmin) {
    return <AdminDashboard onBack={() => window.location.hash = ''} />;
  }

  return (
    <IconGeneratorForm />
  )
}

export default App
