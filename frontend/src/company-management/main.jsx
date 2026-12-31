import React from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Routes,Route} from 'react-router-dom'
import SubscriptionRoutes from '../subscriptions/routes'
import CompanyRoutes from './routes'

createRoot(document.getElementById('app')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/subscriptions/*" element={<SubscriptionRoutes/>}/>
      <Route path="/company-workspace/*" element={<CompanyRoutes/>}/>
      <Route path="/*" element={<CompanyRoutes/>}/>
    </Routes>
  </BrowserRouter>
)
