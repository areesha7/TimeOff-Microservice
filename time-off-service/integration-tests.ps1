# fixed-integration-tests.ps1
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "FIXED INTEGRATION TESTS - Complete Workflows" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

$baseUrl = "http://localhost:3000/api/v1"

# TEST 1: Complete Happy Path
Write-Host "`n[TEST 1] Happy Path Workflow" -ForegroundColor Magenta
Write-Host "Testing: Employee requests → Manager approves → Balance updated" -ForegroundColor Gray

$happyEmp = "happy_$(Get-Date -Format 'yyyyMMddHHmmss')"
Write-Host "  Employee: $happyEmp" -ForegroundColor Gray

# Get initial balance
$initialBalance = Invoke-RestMethod -Uri "$baseUrl/balances/$happyEmp/loc001"
Write-Host "  Initial balance: $($initialBalance.balanceDays) days" -ForegroundColor Gray

# Step 1: Request 3 days
$body = @{
    employeeId = $happyEmp
    locationId = "loc001"
    startDate = "2024-09-01"
    endDate = "2024-09-03"
    reason = "Happy path test"
} | ConvertTo-Json

$createResult = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body
$reqId = $createResult.requestId
Write-Host "  Step 1: Request #$reqId created" -ForegroundColor Green
Write-Host "    Balance after request: $($createResult.balanceAfter) days" -ForegroundColor Gray

# Step 2: Approve
$approveBody = @{reviewedBy = "manager001"} | ConvertTo-Json
$approveResult = Invoke-RestMethod -Uri "$baseUrl/requests/$reqId/approve" -Method PATCH -ContentType "application/json" -Body $approveBody
Write-Host "  Step 2: Request approved (Status: $($approveResult.status))" -ForegroundColor Green

# Step 3: Check final balance (should be initial - 3)
$finalBalance = Invoke-RestMethod -Uri "$baseUrl/balances/$happyEmp/loc001"
$expectedBalance = $initialBalance.balanceDays - 3
Write-Host "  Step 3: Final balance: $($finalBalance.balanceDays) days" -ForegroundColor Gray
Write-Host "    Expected: $expectedBalance days" -ForegroundColor Gray

if ($finalBalance.balanceDays -eq $expectedBalance) {
    Write-Host "  ✓ Happy path successful!" -ForegroundColor Green
} else {
    Write-Host "  ✗ Balance mismatch! Got $($finalBalance.balanceDays), expected $expectedBalance" -ForegroundColor Red
}

# TEST 2: Rejection Workflow
Write-Host "`n[TEST 2] Rejection Workflow" -ForegroundColor Magenta
Write-Host "Testing: Employee requests → Manager rejects → Balance restored" -ForegroundColor Gray

$rejectEmp = "reject_$(Get-Date -Format 'yyyyMMddHHmmss')"
$initialBalance2 = Invoke-RestMethod -Uri "$baseUrl/balances/$rejectEmp/loc001"
Write-Host "  Initial balance: $($initialBalance2.balanceDays) days" -ForegroundColor Gray

$body = @{
    employeeId = $rejectEmp
    locationId = "loc001"
    startDate = "2024-10-01"
    endDate = "2024-10-03"
    reason = "Rejection test"
} | ConvertTo-Json

$createResult = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body
$reqId = $createResult.requestId
Write-Host "  Request #$reqId created (Balance after: $($createResult.balanceAfter))" -ForegroundColor Gray

# Reject
$rejectBody = @{reviewedBy = "manager001"; reason = "Business needs"} | ConvertTo-Json
$rejectResult = Invoke-RestMethod -Uri "$baseUrl/requests/$reqId/reject" -Method PATCH -ContentType "application/json" -Body $rejectBody
Write-Host "  Request rejected (Status: $($rejectResult.status))" -ForegroundColor Green

# Check balance restored
$restoredBalance = Invoke-RestMethod -Uri "$baseUrl/balances/$rejectEmp/loc001"
Write-Host "  Balance after rejection: $($restoredBalance.balanceDays) days" -ForegroundColor Gray

if ($restoredBalance.balanceDays -eq $initialBalance2.balanceDays) {
    Write-Host "  ✓ Balance correctly restored!" -ForegroundColor Green
} else {
    Write-Host "  ✗ Balance not restored correctly" -ForegroundColor Red
}

Write-Host "`n=====================================" -ForegroundColor Cyan
Write-Host "INTEGRATION TESTS COMPLETE" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan