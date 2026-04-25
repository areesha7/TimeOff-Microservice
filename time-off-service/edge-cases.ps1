# fixed-edge-cases.ps1
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "FIXED EDGE CASES - Boundary & Error Conditions" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

$baseUrl = "http://localhost:3000/api/v1"

# EDGE CASE 1: Negative Balance Prevention
Write-Host "`n[EDGE CASE 1] Negative Balance Prevention" -ForegroundColor Red
Write-Host "Testing: System prevents balance from going negative" -ForegroundColor Gray

# Create a new employee
$negEmp = "neg_$(Get-Date -Format 'yyyyMMddHHmmss')"
Write-Host "  Employee: $negEmp" -ForegroundColor Gray

# First, use 8 days (leaving 2 remaining)
Write-Host "  Step 1: Using 8 days from 10-day balance..." -ForegroundColor Gray
$body1 = @{
    employeeId = $negEmp
    locationId = "loc001"
    startDate = "2024-12-01"
    endDate = "2024-12-08"
    reason = "Use 8 days"
} | ConvertTo-Json

$result1 = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body1
Write-Host "    Request #$($result1.requestId) created (Balance left: $($result1.balanceAfter) days)" -ForegroundColor Yellow

# Approve it to actually deduct
$approveBody = @{reviewedBy = "manager001"} | ConvertTo-Json
Invoke-RestMethod -Uri "$baseUrl/requests/$($result1.requestId)/approve" -Method PATCH -ContentType "application/json" -Body $approveBody > $null

# Now try to request 3 days (should fail, only 2 left)
Write-Host "  Step 2: Attempting 3-day request with 2 days remaining..." -ForegroundColor Gray
$body2 = @{
    employeeId = $negEmp
    locationId = "loc001"
    startDate = "2024-12-10"
    endDate = "2024-12-12"
    reason = "Should fail"
} | ConvertTo-Json

try {
    $result2 = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body2 -ErrorAction Stop
    Write-Host "  ✗ FAILED: System accepted 3-day request with only 2 days available!" -ForegroundColor Red
} catch {
    $errorDetail = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "  ✓ PASSED: System correctly rejected request" -ForegroundColor Green
    Write-Host "    Error: $($errorDetail.error)" -ForegroundColor Green
    Write-Host "    Message: $($errorDetail.message)" -ForegroundColor Green
}

# EDGE CASE 2: Invalid Date Range
Write-Host "`n[EDGE CASE 2] Invalid Date Range" -ForegroundColor Red
Write-Host "Testing: System rejects end date before start date" -ForegroundColor Gray

$invalidBody = @{
    employeeId = "invalid_$(Get-Date -Format 'yyyyMMddHHmmss')"
    locationId = "loc001"
    startDate = "2024-12-05"
    endDate = "2024-12-01"
    reason = "Invalid dates"
} | ConvertTo-Json

try {
    $invalidResult = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $invalidBody -ErrorAction Stop
    Write-Host "  ✗ FAILED: System accepted invalid date range" -ForegroundColor Red
} catch {
    $errorDetail = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "  ✓ PASSED: System rejected invalid date range" -ForegroundColor Green
    Write-Host "    Message: $($errorDetail.message)" -ForegroundColor Green
}

# EDGE CASE 3: Manager Balance View
Write-Host "`n[EDGE CASE 3] Manager Balance View with Pending Requests" -ForegroundColor Red
Write-Host "Testing: Manager sees effective balance including pending" -ForegroundColor Gray

$mgrEmp = "mgr_$(Get-Date -Format 'yyyyMMddHHmmss')"
Write-Host "  Employee: $mgrEmp" -ForegroundColor Gray

# Create a pending request for 8 days
$body3 = @{
    employeeId = $mgrEmp
    locationId = "loc001"
    startDate = "2024-12-20"
    endDate = "2024-12-27"
    reason = "8 day request"
} | ConvertTo-Json

$createResult = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body3
Write-Host "  Pending request created for 8 days" -ForegroundColor Gray
Write-Host "  Balance shown to employee: $($createResult.balanceAfter) days (10-8=2)" -ForegroundColor Yellow

Write-Host "`n  ISSUE: Manager sees 2 days, but employee can't take more until request is processed" -ForegroundColor Yellow
Write-Host "  SOLUTION: Add Effective Balance API for managers" -ForegroundColor Cyan

# Try effective balance if available
Write-Host "`n  Testing Effective Balance API..." -ForegroundColor Gray
try {
    $effective = Invoke-RestMethod -Uri "$baseUrl/balances/$mgrEmp/loc001/effective" -ErrorAction SilentlyContinue
    Write-Host "  ✓ Effective Balance API available!" -ForegroundColor Green
    Write-Host "    Current balance: $($effective.currentBalance) days" -ForegroundColor Gray
    Write-Host "    Pending days: $($effective.pendingDays) days" -ForegroundColor Gray
    Write-Host "    Effective balance: $($effective.effectiveBalance) days" -ForegroundColor Green
} catch {
    Write-Host "  ⚠ Effective Balance API not yet implemented" -ForegroundColor Yellow
    Write-Host "  Recommendation: Add GET /api/v1/balances/:id/:loc/effective" -ForegroundColor Cyan
}

Write-Host "`n=====================================" -ForegroundColor Cyan
Write-Host "EDGE CASES TESTING COMPLETE" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan