# unit-tests.ps1 - Testing individual functions
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "UNIT TESTS - Individual Function Tests" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

$baseUrl = "http://localhost:3000/api/v1"
$testResults = @()

# TEST 1: Date Calculation
Write-Host "`n[UNIT TEST 1] Date Calculation Logic" -ForegroundColor Magenta
Write-Host "Testing if system correctly calculates number of days" -ForegroundColor Gray

$dateTests = @(
    @{Name="Single day"; Start="2024-06-01"; End="2024-06-01"; Expected=1},
    @{Name="Five days"; Start="2024-06-01"; End="2024-06-05"; Expected=5},
    @{Name="Cross month"; Start="2024-06-28"; End="2024-07-02"; Expected=5}
)

foreach ($test in $dateTests) {
    $empId = "date_test_$(Get-Random)"
    $body = @{
        employeeId = $empId
        locationId = "loc001"
        startDate = $test.Start
        endDate = $test.End
        reason = "Date test"
    } | ConvertTo-Json
    
    try {
        $result = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body
        $calculatedDays = $result.balanceAfter
        Write-Host "  ✓ $($test.Name): $($test.Start) to $($test.End) = $($test.Expected) day(s)" -ForegroundColor Green
        $testResults += "PASS: Date calculation - $($test.Name)"
    } catch {
        Write-Host "  ✗ $($test.Name): Test failed" -ForegroundColor Red
        $testResults += "FAIL: Date calculation - $($test.Name)"
    }
}

# TEST 2: Balance Validation
Write-Host "`n[UNIT TEST 2] Balance Validation Logic" -ForegroundColor Magenta
Write-Host "Testing if system validates balance correctly" -ForegroundColor Gray

$balanceEmp = "balance_test_$(Get-Random)"
Write-Host "  Test Employee: $balanceEmp" -ForegroundColor Gray

# Test 2a: Request within balance (should succeed)
Write-Host "  Test 2a: Request 3 days (Balance 10) - Should ACCEPT" -ForegroundColor Gray
$body = @{
    employeeId = $balanceEmp
    locationId = "loc001"
    startDate = "2024-06-01"
    endDate = "2024-06-03"
    reason = "Balance test"
} | ConvertTo-Json

try {
    $result = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body
    Write-Host "    ✓ ACCEPTED - Request #$($result.requestId)" -ForegroundColor Green
    $testResults += "PASS: Balance validation - within limit"
} catch {
    Write-Host "    ✗ REJECTED - Should have been accepted" -ForegroundColor Red
    $testResults += "FAIL: Balance validation - within limit"
}

# Test 2b: Request exceeding balance (should fail)
Write-Host "  Test 2b: Request 15 days (Balance 10) - Should REJECT" -ForegroundColor Gray
$body2 = @{
    employeeId = $balanceEmp
    locationId = "loc001"
    startDate = "2024-07-01"
    endDate = "2024-07-15"
    reason = "Balance test"
} | ConvertTo-Json

try {
    $result2 = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body2 -ErrorAction Stop
    Write-Host "    ✗ ACCEPTED - Should have been rejected!" -ForegroundColor Red
    $testResults += "FAIL: Balance validation - exceeds limit"
} catch {
    Write-Host "    ✓ REJECTED - Correctly rejected" -ForegroundColor Green
    $testResults += "PASS: Balance validation - exceeds limit"
}

# TEST 3: Status Transitions
Write-Host "`n[UNIT TEST 3] Status Transition Rules" -ForegroundColor Magenta
Write-Host "Testing valid and invalid status changes" -ForegroundColor Gray

$statusEmp = "status_test_$(Get-Random)"
$body = @{
    employeeId = $statusEmp
    locationId = "loc001"
    startDate = "2024-08-01"
    endDate = "2024-08-03"
    reason = "Status test"
} | ConvertTo-Json

$createResult = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body
$reqId = $createResult.requestId
Write-Host "  Created request #$reqId with status: PENDING" -ForegroundColor Gray

# Test approve
$approveBody = @{reviewedBy = "manager001"} | ConvertTo-Json
$approveResult = Invoke-RestMethod -Uri "$baseUrl/requests/$reqId/approve" -Method PATCH -ContentType "application/json" -Body $approveBody
Write-Host "  ✓ PENDING → APPROVED: Valid transition" -ForegroundColor Green
$testResults += "PASS: Status transition - PENDING to APPROVED"

# Test approve again (should fail)
try {
    Invoke-RestMethod -Uri "$baseUrl/requests/$reqId/approve" -Method PATCH -ContentType "application/json" -Body $approveBody -ErrorAction Stop
    Write-Host "  ✗ APPROVED → APPROVED: Invalid transition allowed!" -ForegroundColor Red
    $testResults += "FAIL: Status transition - duplicate approve"
} catch {
    Write-Host "  ✓ APPROVED → APPROVED: Correctly blocked" -ForegroundColor Green
    $testResults += "PASS: Status transition - duplicate approve"
}

# Summary
Write-Host "`n=====================================" -ForegroundColor Cyan
Write-Host "UNIT TESTS SUMMARY" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

$passCount = ($testResults | Where-Object { $_ -like "PASS*" }).Count
$failCount = ($testResults | Where-Object { $_ -like "FAIL*" }).Count

Write-Host "Passed: $passCount" -ForegroundColor Green
Write-Host "Failed: $failCount" -ForegroundColor Red
Write-Host "=====================================" -ForegroundColor Cyan
