# smoke-test.ps1 - Quick verification that system is working
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "SMOKE TEST - Quick System Verification" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan

$baseUrl = "http://localhost:3000/api/v1"
$testId = "smoke_$(Get-Random)"

Write-Host "`n[TEST] Creating test request..." -ForegroundColor Yellow
$body = @{
    employeeId = $testId
    locationId = "loc001"
    startDate = "2024-12-01"
    endDate = "2024-12-02"
    reason = "Smoke test"
} | ConvertTo-Json

try {
    $result = Invoke-RestMethod -Uri "$baseUrl/requests" -Method POST -ContentType "application/json" -Body $body
    Write-Host "✓ SUCCESS - System is operational" -ForegroundColor Green
    Write-Host "  Request ID: $($result.requestId)" -ForegroundColor Green
    Write-Host "  Status: $($result.status)" -ForegroundColor Green
} catch {
    Write-Host "✗ FAILED - System not responding correctly" -ForegroundColor Red
    Write-Host "  Error: $_" -ForegroundColor Red
}

Write-Host "`n=====================================" -ForegroundColor Cyan
