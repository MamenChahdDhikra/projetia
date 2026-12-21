import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import './index.css'
import SettingsBar from './components/SettingsBar'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import UserDashboard from './pages/UserDashboard'
import TicketDetails from './pages/TicketDetails'
import CompanyRegister from './pages/CompanyRegister'
import CompanyLogin from './pages/CompanyLogin'
import CompanyDashboard from './pages/CompanyDashboard'
import WorkersManagement from './pages/WorkersManagement'
import InventoryManagement from './pages/InventoryManagement'
import BudgetsManagement from './pages/BudgetsManagement'
import EmployeesManagement from './pages/EmployeesManagement'
import CustomersManagement from './pages/CustomersManagement'
import AuditLogs from './pages/AuditLogs'
import PolicySearch from './pages/PolicySearch'
import PolicyIngestion from './pages/PolicyIngestion'
import WorkflowExecution from './pages/WorkflowExecution'
import FileImports from './pages/FileImports'
import CompaniesList from './pages/CompaniesList'

export default function App() {
  return (
    <BrowserRouter>
      <SettingsBar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/ticket/:id" element={<TicketDetails />} />
        <Route path="/company/register" element={<CompanyRegister />} />
        <Route path="/company/login" element={<CompanyLogin />} />
        <Route path="/company/dashboard" element={<CompanyDashboard />} />
        <Route path="/company/workers" element={<WorkersManagement />} />
        <Route path="/company/inventory" element={<InventoryManagement />} />
        <Route path="/company/budgets" element={<BudgetsManagement />} />
        <Route path="/company/employees" element={<EmployeesManagement />} />
        <Route path="/company/customers" element={<CustomersManagement />} />
        <Route path="/company/audit-logs" element={<AuditLogs />} />
        <Route path="/company/policy-search" element={<PolicySearch />} />
        <Route path="/company/policy-ingestion" element={<PolicyIngestion />} />
        <Route path="/company/workflow" element={<WorkflowExecution />} />
        <Route path="/company/imports" element={<FileImports />} />
        <Route path="/admin/companies" element={<CompaniesList />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}
