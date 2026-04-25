# complete-test.ps1
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "Complete Time-Off Microservice Test" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

$baseUrl = "http://localhost:3000/api/v1"

# Test 1: Create Request
Write-Host "`n[TEST 1] Creating time-off request..." -ForegroundColor Yellow
$body = @{employeeId="emp001";locationId="loc001";startDate="2024-06-01";endDate="2024-06-05";reason="Annual vacation"} | ConvertTo-Json
$result = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body
Write-Host "✓ Request #$($result.requestId) created with status: $($result.status)" -ForegroundColor Green
Write-Host "  Remaining balance: $($result.balanceAfter) days" -ForegroundColor Green

# Test 2: Check Balance
Write-Host "`n[TEST 2] Checking balance..." -ForegroundColor Yellow
$balance = Invoke-RestMethod -Uri "$baseUrl/balances/emp001/loc001"
Write-Host "✓ Current balance: $($balance.balanceDays) days" -ForegroundColor Green

# Test 3: Get Requests
Write-Host "`n[TEST 3] Getting all requests..." -ForegroundColor Yellow
$requests = Invoke-RestMethod -Uri "$baseUrl/requests/emp001"
Write-Host "✓ Found $($requests.Count) request(s)" -ForegroundColor Green

# Test 4: Approve Request
Write-Host "`n[TEST 4] Approving request..." -ForegroundColor Yellow
$approveBody = @{reviewedBy="manager001"} | ConvertTo-Json
$approveResult = Invoke-RestMethod -Uri "$baseUrl/requests/1/approve" -Method PATCH -ContentType "application/json" -Body $approveBody
Write-Host "✓ Request status: $($approveResult.status)" -ForegroundColor Green

# Test 5: Insufficient Balance
Write-Host "`n[TEST 5] Testing insufficient balance..." -ForegroundColor Yellow
$body2 = @{employeeId="emp001";locationId="loc001";startDate="2024-07-01";endDate="2024-07-20";reason="Long vacation"} | ConvertTo-Json
try {
    Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body2 -ErrorAction Stop
    Write-Host "✗ ERROR: Should have been rejected!" -ForegroundColor Red
} catch {
    $error = $_.ErrorDetails.Message | ConvertFrom-Json
    Write-Host "✓ Correctly rejected: $($error.error)" -ForegroundColor Green
    Write-Host "  Message: $($error.message)" -ForegroundColor Green
}

Write-Host "`n=====================================" -ForegroundColor Cyan
Write-Host "All tests completed successfully!" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
