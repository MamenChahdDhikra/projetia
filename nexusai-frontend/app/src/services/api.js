const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1'

// Helper function to handle API responses
async function handleResponse(response) {
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.detail || 'An error occurred')
  }
  return response.json()
}

// Company Authentication
export async function registerCompany(formData) {
  const response = await fetch(`${API_BASE_URL}/auth/company/register`, {
    method: 'POST',
    body: formData,
  })
  return handleResponse(response)
}

export async function companyLogin(email, password) {
  const response = await fetch(`${API_BASE_URL}/auth/company/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })
  return handleResponse(response)
}

// Worker Authentication
export async function workerLogin(companyId, email, password) {
  const response = await fetch(`${API_BASE_URL}/auth/worker/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ company_id: companyId, email, password }),
  })
  return handleResponse(response)
}

// External User Authentication
export async function registerExternalUser(email, password, fullName) {
  const response = await fetch(`${API_BASE_URL}/auth/external/signup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password, full_name: fullName }),
  })
  return handleResponse(response)
}

export async function externalUserLogin(email, password) {
  const response = await fetch(`${API_BASE_URL}/auth/external/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })
  return handleResponse(response)
}

// Company Data
export async function getCompanyDetails(companyId, accessToken) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/details`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getWorkers(companyId, accessToken, limit = 100) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/workers?limit=${limit}`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getWorkersSummary(companyId, accessToken) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/workers/summary`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getInventory(companyId, accessToken, itemName = null, limit = 50) {
  let url = `${API_BASE_URL}/admin/companies/${companyId}/inventory?limit=${limit}`
  if (itemName) {
    url += `&item_name=${encodeURIComponent(itemName)}`
  }
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getBudgets(companyId, accessToken) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/budgets`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getEmployees(companyId, accessToken, department = null, limit = 25) {
  let url = `${API_BASE_URL}/admin/companies/${companyId}/employees?limit=${limit}`
  if (department) {
    url += `&department=${encodeURIComponent(department)}`
  }
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getCustomers(companyId, accessToken, limit = 25) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/customers?limit=${limit}`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getAuditLogs(companyId, accessToken, limit = 50) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/audit-logs?limit=${limit}`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

export async function getPolicies(companyId, accessToken, department = null, limit = 50) {
  let url = `${API_BASE_URL}/admin/companies/${companyId}/policies?limit=${limit}`
  if (department) {
    url += `&department=${encodeURIComponent(department)}`
  }
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

// Data Management
export async function upsertInventory(companyId, accessToken, data) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/inventory`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify(data),
  })
  return handleResponse(response)
}

export async function upsertBudget(companyId, accessToken, data) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/budgets`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify(data),
  })
  return handleResponse(response)
}

export async function upsertEmployee(companyId, accessToken, data) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/employees`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify(data),
  })
  return handleResponse(response)
}

export async function upsertCustomer(companyId, accessToken, data) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/customers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify(data),
  })
  return handleResponse(response)
}

// Policy Search
export async function searchPolicies(companyId, accessToken, query, department = null, topK = 5) {
  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/policies/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      company_id: companyId,
      query,
      department,
      top_k: topK,
    }),
  })
  return handleResponse(response)
}

// Ticket Management
export async function createTicket(companyId, accessToken, subject, description, priority = 'medium', externalUserId = null) {
  const response = await fetch(`${API_BASE_URL}/tickets/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      company_id: companyId,
      external_user_id: externalUserId,
      subject,
      description,
      priority,
      access_token: accessToken,
    }),
  })
  return handleResponse(response)
}

// Get User Tickets
export async function getUserTickets(externalUserId, limit = 50, accessToken = localStorage.getItem('access_token')) {
  const response = await fetch(`${API_BASE_URL}/tickets/user/${externalUserId}?limit=${limit}`, {
    headers: accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {},
  })
  return handleResponse(response)
}

// Get Company Tickets
export async function getCompanyTickets(companyId, limit = 50, accessToken = localStorage.getItem('access_token')) {
  const response = await fetch(`${API_BASE_URL}/tickets/company/${companyId}?limit=${limit}`, {
    headers: accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {},
  })
  return handleResponse(response)
}

// Get Single Ticket
export async function getTicket(ticketId) {
  const response = await fetch(`${API_BASE_URL}/tickets/${ticketId}`)
  return handleResponse(response)
}

// Dashboard Status
export async function getDashboardStatus(companyId, accessToken) {
  const response = await fetch(`${API_BASE_URL}/admin/dashboard/status/${companyId}`, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })
  return handleResponse(response)
}

// Browse Companies
export async function getCompanies(limit = 50) {
  const response = await fetch(`${API_BASE_URL}/admin/companies?limit=${limit}`)
  return handleResponse(response)
}

// Health Check
export async function healthCheck() {
  const response = await fetch(`${API_BASE_URL}/health`)
  return handleResponse(response)
}

// Policy Ingestion
export async function ingestPolicy(companyId, accessToken, department, sourceName, file) {
  const formData = new FormData()
  formData.append('company_id', companyId)
  formData.append('department', department)
  formData.append('source_name', sourceName)
  formData.append('file', file)

  const response = await fetch(`${API_BASE_URL}/admin/policies/ingest`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
    body: formData,
  })
  return handleResponse(response)
}

// Workflow Execution
export async function executeWorkflow(companyId, accessToken, query, userRole = 'external') {
  const response = await fetch(`${API_BASE_URL}/workflow/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      company_id: companyId,
      query,
      user_role: userRole,
      access_token: accessToken,
    }),
  })
  return handleResponse(response)
}

// File Imports
export async function importWorkers(companyId, accessToken, file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/imports/workers`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
    body: formData,
  })
  return handleResponse(response)
}

export async function importCompanyData(companyId, accessToken, file) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch(`${API_BASE_URL}/admin/companies/${companyId}/imports/company-data`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
    body: formData,
  })
  return handleResponse(response)
}
