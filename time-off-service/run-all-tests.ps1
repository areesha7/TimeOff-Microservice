# run-all-tests.ps1 - Complete test suite runner
Write-Host @"
╔══════════════════════════════════════════════════════════════╗
║     TIME-OFF MICROSERVICE - COMPLETE TEST SUITE              ║
║                                                              ║
║  Testing: Unit Tests | Integration Tests | Edge Cases        ║
╚══════════════════════════════════════════════════════════════╝
"@ -ForegroundColor Cyan

# Check if server is running
Write-Host "`n[PRE-CHECK] Verifying server status..." -ForegroundColor Yellow

$maxRetries = 5
$retryCount = 0
$serverRunning = $false

while ($retryCount -lt $maxRetries -and !$serverRunning) {
    try {
        $healthCheck = Invoke-RestMethod -Uri "http://localhost:3000/api/v1/balances/emp001/loc001" -ErrorAction Stop
        $serverRunning = $true
        Write-Host "✓ Server is running on port 3000" -ForegroundColor Green
    } catch {
        $retryCount++
        if ($retryCount -lt $maxRetries) {
            Write-Host "  Waiting for server to start... (Attempt $retryCount/$maxRetries)" -ForegroundColor Gray
            Start-Sleep -Seconds 2
        }
    }
}

if (!$serverRunning) {
    Write-Host "✗ Server is NOT running!" -ForegroundColor Red
    Write-Host "`nPlease start the server first:" -ForegroundColor Yellow
    Write-Host "  npm run start:dev" -ForegroundColor White
    Write-Host "`nThen run this script again." -ForegroundColor Yellow
    exit 1
}

# Menu
Write-Host "`nSelect test suite to run:" -ForegroundColor Cyan
Write-Host "  1. Smoke Test (Quick Check)" -ForegroundColor Gray
Write-Host "  2. Unit Tests Only" -ForegroundColor Gray
Write-Host "  3. Integration Tests Only" -ForegroundColor Gray
Write-Host "  4. Edge Cases Only" -ForegroundColor Gray
Write-Host "  5. Run ALL Tests" -ForegroundColor Gray
Write-Host "  6. Exit" -ForegroundColor Gray

$choice = Read-Host "`nEnter choice (1-6)"

switch ($choice) {
    "1" { 
        Write-Host "`nRunning Smoke Test..." -ForegroundColor Green
        if (Test-Path ".\smoke-test.ps1") {
            .\smoke-test.ps1
        } else {
            Write-Host "✗ smoke-test.ps1 not found!" -ForegroundColor Red
        }
    }
    "2" { 
        Write-Host "`nRunning Unit Tests..." -ForegroundColor Green
        if (Test-Path ".\unit-tests.ps1") {
            .\unit-tests.ps1
        } else {
            Write-Host "✗ unit-tests.ps1 not found!" -ForegroundColor Red
        }
    }
    "3" { 
        Write-Host "`nRunning Integration Tests..." -ForegroundColor Green
        if (Test-Path ".\integration-tests.ps1") {
            .\integration-tests.ps1
        } else {
            Write-Host "✗ integration-tests.ps1 not found!" -ForegroundColor Red
        }
    }
    "4" { 
        Write-Host "`nRunning Edge Cases..." -ForegroundColor Green
        if (Test-Path ".\edge-cases.ps1") {
            .\edge-cases.ps1
        } else {
            Write-Host "✗ edge-cases.ps1 not found!" -ForegroundColor Red
        }
    }
    "5" { 
        Write-Host "`nRunning ALL TESTS..." -ForegroundColor Green
        Write-Host "=====================================" -ForegroundColor Cyan
        
        if (Test-Path ".\smoke-test.ps1") { 
            Write-Host "`n>>> SMOKE TEST <<<" -ForegroundColor Cyan
            .\smoke-test.ps1 
        }
        if (Test-Path ".\unit-tests.ps1") { 
            Write-Host "`n>>> UNIT TESTS <<<" -ForegroundColor Cyan
            .\unit-tests.ps1 
        }
        if (Test-Path ".\integration-tests.ps1") { 
            Write-Host "`n>>> INTEGRATION TESTS <<<" -ForegroundColor Cyan
            .\integration-tests.ps1 
        }
        if (Test-Path ".\edge-cases.ps1") { 
            Write-Host "`n>>> EDGE CASES <<<" -ForegroundColor Cyan
            .\edge-cases.ps1 
        }
    }
    "6" { 
        Write-Host "Exiting..." -ForegroundColor Yellow
        exit 0
    }
    default { 
        Write-Host "Invalid choice. Exiting..." -ForegroundColor Red
    }
}

Write-Host "`n╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║                    TESTING COMPLETE                            ║" -ForegroundColor Green
Write-Host "╚══════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan
