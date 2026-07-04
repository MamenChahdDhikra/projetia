import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getEmployees, upsertEmployee } from '../services/api'
import '../styles/Dashboard.css'

export default function EmployeesManagement() {
  const [loading, setLoading] = useState(true)
  const [employees, setEmployees] = useState([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [form, setForm] = useState({ full_name: '', email: '', department_name: '', job_title: '', status: 'active', custom_attributes: {} })
  const [searchTerm, setSearchTerm] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    loadEmployees()
  }, [])

  const loadEmployees = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const data = await getEmployees(companyId, accessToken, departmentFilter || null, 100)
      setEmployees(data)
    } catch (error) {
      // Error loading employees
    } finally {
      setLoading(false)
    }
  }

  const handleAddEmployee = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      await upsertEmployee(companyId, accessToken, form)
      alert(t('management.employeeAdded'))
      setForm({ full_name: '', email: '', department_name: '', job_title: '', status: 'active', custom_attributes: {} })
      setShowAddModal(false)
      loadEmployees()
    } catch (error) {
      // Error adding employee
      alert(t('management.employeeError'))
    } finally {
      setSubmitting(false)
    }
  }

  const filteredEmployees = employees.filter(employee =>
    employee.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    employee.department_name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const departments = [...new Set(employees.map(e => e.department_name).filter(Boolean))]

  if (loading) {
    return (
      <div className="page-layout">
        <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
        <main className="main-content">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <p>{t('common.loading')}</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="page-layout">
      <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('management.employees')}</h1>
          <p>{t('management.employeesSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('management.totalEmployees')}</div><div className="stat-value">{employees.length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.active')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{employees.filter(e => e.status === 'active').length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.inactive')}</div><div className="stat-value" style={{ color: 'var(--warning)' }}>{employees.filter(e => e.status !== 'active').length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.departments')}</div><div className="stat-value">{departments.length}</div></div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.allEmployees')}</span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <select
                value={departmentFilter}
                onChange={e => setDepartmentFilter(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg2)',
                  color: 'var(--text)',
                  fontSize: '13px',
                }}
              >
                <option value="">{t('management.allDepartments')}</option>
                {departments.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder={t('management.searchEmployees')}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg2)',
                  color: 'var(--text)',
                  fontSize: '13px',
                  width: '250px'
                }}
              />
              <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)}>
                {t('management.addEmployee')}
              </button>
            </div>
          </div>
          <div className="panel-body" style={{ padding: '0 22px' }}>
            {filteredEmployees.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.name')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.email')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.department')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.jobTitle')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map(employee => (
                    <tr key={employee.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{employee.full_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }}>{employee.email || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{employee.department_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{employee.job_title || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>
                        <span className={`badge badge-${employee.status === 'active' ? 'resolved' : 'pending'}`}>
                          {employee.status || 'unknown'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text3)' }}>
                {t('management.noEmployees')}
              </div>
            )}
          </div>
        </div>

        {showAddModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}>
            <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: '24px', width: '400px', maxWidth: '90%' }}>
              <h2 style={{ marginBottom: '16px' }}>{t('management.addEmployee')}</h2>
              <form onSubmit={handleAddEmployee} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="input-group">
                  <label>{t('management.fullName')}</label>
                  <input
                    type="text"
                    value={form.full_name}
                    onChange={e => setForm({ ...form, full_name: e.target.value })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.email')}</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.departmentName')}</label>
                  <input
                    type="text"
                    value={form.department_name}
                    onChange={e => setForm({ ...form, department_name: e.target.value })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.jobTitle')}</label>
                  <input
                    type="text"
                    value={form.job_title}
                    onChange={e => setForm({ ...form, job_title: e.target.value })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.status')}</label>
                  <select
                    value={form.status}
                    onChange={e => setForm({ ...form, status: e.target.value })}
                    disabled={submitting}
                  >
                    <option value="active">{t('management.active')}</option>
                    <option value="inactive">{t('management.inactive')}</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)} disabled={submitting}>
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? t('management.adding') : t('management.add')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
