# Frontend Spec

## Goal
Build a dashboard-style frontend for the enterprise workflow platform where:
- Companies onboard themselves by uploading worker CSVs, company-data CSVs, and policy PDFs.
- Internal workers log in with company-issued credentials.
- External users sign up and log in normally.
- Each department exposes its services, available products, and allowed actions.

## Core Areas

### 1. Public Auth
- Company registration page
- Company login page
- Worker login page
- External user signup page
- External user login page

### 2. Company Onboarding
- Company name, admin email, password
- Upload workers CSV
- Upload company-data CSV
- Upload one or more policy PDFs
- Show upload status, imported worker count, imported record counts, and policy ingestion results
- Show `company_id` and session token after registration

### 3. Company Dashboard
- Company profile summary
- Department cards
- Recent workflow requests and audit logs
- Inventory, budgets, employees, customers, and policies tabs
- Manual create/update forms for budgets, inventory, employees, and customers
- Worker availability summary: available, on leave, total
- Worker profile cards with request count and leave status

### 4. Department Services Catalog
Each department should show:
- What the department does
- What products or records it manages
- What actions an internal worker can perform
- What actions an external user can request
- What the workflow can approve automatically versus what needs human review

## Departments and Services

### Operations
- Products: inventory items, warehouse stock, equipment requests
- Worker actions:
  - Add inventory item
  - Update stock count
  - Review stock status
  - Trigger procurement request
- External user actions:
  - Request support related to delivered products or inventory issues

### Finance
- Products: budgets, invoices, expense records, allocation reports
- Worker actions:
  - Create or update department budget
  - Review spend versus allocated amount
  - Add budget notes
- External user actions:
  - Ask for billing or payment support

### HR
- Products: employees, departments, onboarding records
- Worker actions:
  - Add worker record
  - Update department or job title
  - Review onboarding status
  - Review who is on vacation or on leave
- External user actions:
  - Ask about HR policies or support cases

### IT
- Products: devices, access requests, system support records
- Worker actions:
  - Request device replacement
  - Update access-related support entries
  - Review equipment inventory
- External user actions:
  - Report technical issues or access problems

### Legal
- Products: policy documents, compliance notes, contract references
- Worker actions:
  - Upload policy PDFs
  - Search policy content
  - Review compliance guidance
- External user actions:
  - Ask policy or compliance questions

### Sales
- Products: leads, customers, renewals, pricing requests
- Worker actions:
  - Add or update customer records
  - Review renewal pipeline
  - Log pricing requests
- External user actions:
  - Ask about product availability or customer support follow-up

### Customer Support
- Products: tickets, complaints, refund cases, support requests
- Worker actions:
  - Review cases
  - Update ticket status
  - Attach internal notes
- External user actions:
  - Create support requests
  - Ask status questions

## Key UI Components
- Sidebar navigation
- Top bar with current company and user role
- Department switcher
- KPI cards
- Activity timeline
- Table views for workers, inventory, budgets, customers, and audits
- File upload drop zone
- Workflow simulator form
- Result panel with:
  - routing decision
  - approval/rejection reason
  - expected DB updates
  - audit trail

## Workflow Result Display
When approved:
- Show the department routed
- Show the proposed action
- Show the expected DB updates in plain language
- Show the final status as Approved or Executed
- Show the requester name, email, request count, and leave status

When rejected:
- Show the exact reason for rejection
- Show the missing or conflicting information
- Show whether the user can resubmit with more details

## Suggested API Data To Render
- `GET /api/v1/admin/companies/{company_id}/details`
- `GET /api/v1/admin/companies/{company_id}/workers`
- `GET /api/v1/admin/companies/{company_id}/workers/summary`
- `GET /api/v1/admin/companies/{company_id}/inventory`
- `GET /api/v1/admin/companies/{company_id}/budgets`
- `GET /api/v1/admin/companies/{company_id}/employees`
- `GET /api/v1/admin/companies/{company_id}/customers`
- `GET /api/v1/admin/companies/{company_id}/policies`
- `GET /api/v1/admin/dashboard/status/{company_id}`
- `POST /api/v1/workflow/execute`

## UX Notes
- Keep onboarding as a guided stepper.
- Make company registration the first-class flow.
- Make workers sign in only, not sign up.
- Use clear language for approvals and rejections.
- For workflow results, always show why the decision happened.
