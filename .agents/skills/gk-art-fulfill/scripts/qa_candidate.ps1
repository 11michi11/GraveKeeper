param(
  [Parameter(Mandatory = $true)]
  [string]$Candidate,

  [Parameter(Mandatory = $true)]
  [string]$OutPath,

  [int]$Cols = 4,
  [int]$Rows = 4,
  [int]$NativeCellW = 128,
  [int]$NativeCellH = 128,
  [int]$PreviewSize = 0,

  [ValidateSet('cyan', 'magenta', 'none')]
  [string]$KeyColor = 'magenta',

  [int]$KeyTolerance = 48,

  [ValidateSet('grid', 'sprite4x4', 'single')]
  [string]$Mode = 'grid',

  [string]$Reference = '',
  [string]$NeighborBg = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

function Resolve-FullPath([string]$PathValue) {
  return [System.IO.Path]::GetFullPath($PathValue)
}

function Get-KeyedCellBitmap(
  [System.Drawing.Bitmap]$Source,
  [int]$SrcX,
  [int]$SrcY,
  [int]$SrcW,
  [int]$SrcH,
  [int]$DstW,
  [int]$DstH,
  [string]$KeyName,
  [int]$Tol
) {
  $cell = New-Object System.Drawing.Bitmap($DstW, $DstH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($cell)
  try {
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.DrawImage($Source, (New-Object System.Drawing.Rectangle(0, 0, $DstW, $DstH)), (New-Object System.Drawing.Rectangle($SrcX, $SrcY, $SrcW, $SrcH)), [System.Drawing.GraphicsUnit]::Pixel)
  } finally {
    $g.Dispose()
  }

  $rect = New-Object System.Drawing.Rectangle(0, 0, $DstW, $DstH)
  $data = $cell.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $edgeHits = 0
  $minY = $DstH
  $maxY = -1
  try {
    $stride = [Math]::Abs($data.Stride)
    $byteCount = $stride * $DstH
    $bytes = New-Object byte[] $byteCount
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $bytes, 0, $byteCount)

    $kr = 255; $kg = 0; $kb = 255
    if ($KeyName -eq 'cyan') { $kr = 0; $kg = 255; $kb = 255 }
    $tolSq = $Tol * $Tol
    $softSq = ($Tol + 38) * ($Tol + 38)

    for ($y = 0; $y -lt $DstH; $y++) {
      $rowOff = $y * $stride
      $isBorderY = ($y -eq 0 -or $y -eq ($DstH - 1))
      for ($x = 0; $x -lt $DstW; $x++) {
        $i = $rowOff + $x * 4
        $b = [int]$bytes[$i]
        $gr = [int]$bytes[$i + 1]
        $r = [int]$bytes[$i + 2]
        $a = [int]$bytes[$i + 3]

        if ($KeyName -ne 'none' -and $a -gt 0) {
          $dr = $r - $kr
          $dg = $gr - $kg
          $db = $b - $kb
          $distSq = $dr * $dr + $dg * $dg + $db * $db
          if ($distSq -le $tolSq) {
            $bytes[$i + 3] = 0
            $a = 0
          } elseif ($distSq -le $softSq) {
            # Neutralize chroma fringe for preview readability
            if ($KeyName -eq 'magenta') {
              $cap = [Math]::Min($r, $b)
              if ($cap -gt $gr + 25) {
                $target = [byte][Math]::Min(255, $gr + 15)
                $bytes[$i] = $target
                $bytes[$i + 2] = $target
              }
            } elseif ($KeyName -eq 'cyan') {
              $cap = [Math]::Min($gr, $b)
              if ($cap -gt $r + 25) {
                $target = [byte][Math]::Min(255, $r + 15)
                $bytes[$i] = $target
                $bytes[$i + 1] = $target
              }
            }
          }
        }

        if ($a -gt 32) {
          if ($y -lt $minY) { $minY = $y }
          if ($y -gt $maxY) { $maxY = $y }
          if ($isBorderY -or $x -eq 0 -or $x -eq ($DstW - 1)) {
            $edgeHits++
          }
        }
      }
    }

    [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $data.Scan0, $byteCount)
  } finally {
    $cell.UnlockBits($data)
  }

  return [pscustomobject]@{
    Bitmap = $cell
    EdgeHits = $edgeHits
    MinY = $minY
    MaxY = $maxY
  }
}

$candPath = Resolve-FullPath $Candidate
if (-not (Test-Path -LiteralPath $candPath)) {
  throw "Candidate image not found: $candPath"
}

$fullOutPath = Resolve-FullPath $OutPath
$outParent = [System.IO.Path]::GetDirectoryName($fullOutPath)
if (-not [string]::IsNullOrWhiteSpace($outParent)) {
  New-Item -ItemType Directory -Force -Path $outParent | Out-Null
}

if ($Mode -eq 'single') {
  $Cols = 1
  $Rows = 1
}

$srcBmp = $null
$refImg = $null
$bgImg = $null
$sheetBmp = $null
$sheetG = $null
$cellResults = @()

try {
  $rawImg = [System.Drawing.Image]::FromFile($candPath)
  try {
    $srcBmp = New-Object System.Drawing.Bitmap($rawImg.Width, $rawImg.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $copyG = [System.Drawing.Graphics]::FromImage($srcBmp)
    try {
      $copyG.DrawImage($rawImg, 0, 0, $rawImg.Width, $rawImg.Height)
    } finally {
      $copyG.Dispose()
    }
  } finally {
    $rawImg.Dispose()
  }

  $srcW = $srcBmp.Width
  $srcH = $srcBmp.Height
  $aspect = [Math]::Round($srcW / [double]$srcH, 3)

  if (-not [string]::IsNullOrWhiteSpace($Reference)) {
    $refPath = Resolve-FullPath $Reference
    if (-not (Test-Path -LiteralPath $refPath)) {
      throw "Reference image not found: $refPath"
    }
    $refImg = [System.Drawing.Image]::FromFile($refPath)
  }

  if (-not [string]::IsNullOrWhiteSpace($NeighborBg)) {
    $bgPath = Resolve-FullPath $NeighborBg
    if (-not (Test-Path -LiteralPath $bgPath)) {
      throw "NeighborBg image not found: $bgPath"
    }
    $bgImg = [System.Drawing.Image]::FromFile($bgPath)
  }

  # Slice & key every cell at native resolution
  $edgeWarnings = @()
  $rowFeetMin = @()
  $rowFeetMax = @()

  for ($r = 0; $r -lt $Rows; $r++) {
    $rMinFeet = $NativeCellH
    $rMaxFeet = -1
    for ($c = 0; $c -lt $Cols; $c++) {
      $sx = [int][Math]::Round($c * $srcW / [double]$Cols)
      $sy = [int][Math]::Round($r * $srcH / [double]$Rows)
      $sw = [int][Math]::Max(1, [Math]::Round(($c + 1) * $srcW / [double]$Cols) - $sx)
      $sh = [int][Math]::Max(1, [Math]::Round(($r + 1) * $srcH / [double]$Rows) - $sy)
      $res = Get-KeyedCellBitmap -Source $srcBmp -SrcX $sx -SrcY $sy -SrcW $sw -SrcH $sh -DstW $NativeCellW -DstH $NativeCellH -KeyName $KeyColor -Tol $KeyTolerance
      $cellResults += $res
      if ($res.EdgeHits -gt 0) {
        $edgeWarnings += ("R{0}C{1} ({2} edge px)" -f ($r + 1), ($c + 1), $res.EdgeHits)
      }
      if ($res.MaxY -ge 0) {
        if ($res.MaxY -lt $rMinFeet) { $rMinFeet = $res.MaxY }
        if ($res.MaxY -gt $rMaxFeet) { $rMaxFeet = $res.MaxY }
      }
    }
    $rowFeetMin += $rMinFeet
    $rowFeetMax += $rMaxFeet
  }

  # Layout contact sheet
  $pad = 24
  $headerH = 38
  $leftTargetW = 620
  $leftScale = $leftTargetW / [double]$srcW
  $leftW = $leftTargetW
  $leftH = [int][Math]::Max(160, [Math]::Round($srcH * $leftScale))

  $slotGap = 8
  $rightGridW = $Cols * $NativeCellW + ($Cols - 1) * $slotGap
  $rightGridH = $Rows * $NativeCellH + ($Rows - 1) * $slotGap

  $thumbSectionH = 0
  if ($PreviewSize -gt 0) {
    $thumbGap = 8
    $thumbsPerRow = [Math]::Max(1, [int][Math]::Floor(($rightGridW + $thumbGap) / [double]($PreviewSize + $thumbGap)))
    $thumbRows = [int][Math]::Ceiling(($Cols * $Rows) / [double]$thumbsPerRow)
    $thumbSectionH = 30 + $thumbRows * ($PreviewSize + $thumbGap)
  }

  $refSectionH = 0
  $refDrawW = 0
  $refDrawH = 0
  if ($refImg) {
    $refTargetW = [Math]::Max($rightGridW, 380)
    $refScale = [Math]::Min($refTargetW / [double]$refImg.Width, 340.0 / [double]$refImg.Height)
    $refDrawW = [int][Math]::Max(1, [Math]::Round($refImg.Width * $refScale))
    $refDrawH = [int][Math]::Max(1, [Math]::Round($refImg.Height * $refScale))
    $refSectionH = 32 + $refDrawH
  }

  $rightW = [Math]::Max($rightGridW, $refDrawW)
  $rightTotalH = $rightGridH + $thumbSectionH + $refSectionH + $(if ($refSectionH -gt 0) { $pad } else { 0 }) + $(if ($thumbSectionH -gt 0) { $pad } else { 0 })

  $sheetW = $pad + $leftW + $pad + $rightW + $pad
  $sheetH = $headerH + $pad + [Math]::Max($leftH, $rightTotalH) + $pad

  $sheetBmp = New-Object System.Drawing.Bitmap($sheetW, $sheetH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $sheetG = [System.Drawing.Graphics]::FromImage($sheetBmp)
  $sheetG.Clear([System.Drawing.Color]::FromArgb(255, 16, 18, 24))
  $sheetG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $sheetG.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half

  $titleFont = New-Object System.Drawing.Font('Consolas', 12, [System.Drawing.FontStyle]::Bold)
  $labelFont = New-Object System.Drawing.Font('Consolas', 10, [System.Drawing.FontStyle]::Regular)
  $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 224, 214, 190))
  $mutedBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 150, 158, 176))
  $slotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 20, 21, 26))
  $slotBorderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 52, 57, 70), 1)
  $gridPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(200, 255, 210, 90), 1)
  $headPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(190, 90, 220, 255), 1)
  $feetPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(210, 255, 216, 70), 1)

  try {
    $warnText = if ($edgeWarnings.Count -gt 0) { "EDGE WARN: $($edgeWarnings.Count)" } else { 'EDGES OK' }
    $headerText = "QA SHEET | $([System.IO.Path]::GetFileName($candPath)) | ${srcW}x${srcH} (ratio $aspect) | key=$KeyColor | mode=$Mode | $warnText"
    $sheetG.DrawString($headerText, $titleFont, $textBrush, $pad, 10)

    # Left panel: raw candidate + grid overlay + optional sprite4x4 rulers
    $leftX = $pad
    $leftY = $headerH + $pad
    $sheetG.DrawString("Raw Candidate (${Cols}x${Rows} grid)", $labelFont, $mutedBrush, $leftX, $leftY - 18)
    $sheetG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBilinear
    $sheetG.DrawImage($srcBmp, (New-Object System.Drawing.Rectangle($leftX, $leftY, $leftW, $leftH)))
    $sheetG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor

    for ($c = 1; $c -lt $Cols; $c++) {
      $gx = $leftX + [int][Math]::Round($c * $leftW / [double]$Cols)
      $sheetG.DrawLine($gridPen, $gx, $leftY, $gx, $leftY + $leftH)
    }
    for ($r = 1; $r -lt $Rows; $r++) {
      $gy = $leftY + [int][Math]::Round($r * $leftH / [double]$Rows)
      $sheetG.DrawLine($gridPen, $leftX, $gy, $leftX + $leftW, $gy)
    }
    $sheetG.DrawRectangle($slotBorderPen, $leftX, $leftY, $leftW, $leftH)

    if ($Mode -eq 'sprite4x4') {
      for ($r = 0; $r -lt $Rows; $r++) {
        $rowTop = $leftY + [int][Math]::Round($r * $leftH / [double]$Rows)
        $rowPxH = $leftH / [double]$Rows
        $firstRes = $cellResults[$r * $Cols]
        if ($firstRes.MaxY -ge 0) {
          $fy = $rowTop + [int][Math]::Round(($firstRes.MaxY / [double]$NativeCellH) * $rowPxH)
          $hy = $rowTop + [int][Math]::Round(($firstRes.MinY / [double]$NativeCellH) * $rowPxH)
          $sheetG.DrawLine($feetPen, $leftX, $fy, $leftX + $leftW, $fy)
          $sheetG.DrawLine($headPen, $leftX, $hy, $leftX + $leftW, $hy)
        }
      }
    }

    # Right-top panel: native keyed cells on neighbor tile or dark UI slot
    $rightX = $pad + $leftW + $pad
    $curY = $headerH + $pad
    $sheetG.DrawString("Keyed Native Size (${NativeCellW}x${NativeCellH})", $labelFont, $mutedBrush, $rightX, $curY - 18)

    for ($r = 0; $r -lt $Rows; $r++) {
      for ($c = 0; $c -lt $Cols; $c++) {
        $dx = $rightX + $c * ($NativeCellW + $slotGap)
        $dy = $curY + $r * ($NativeCellH + $slotGap)
        $dstRect = New-Object System.Drawing.Rectangle($dx, $dy, $NativeCellW, $NativeCellH)
        if ($bgImg) {
          for ($ty = 0; $ty -lt $NativeCellH; $ty += 64) {
            for ($tx = 0; $tx -lt $NativeCellW; $tx += 64) {
              $tw = [Math]::Min(64, $NativeCellW - $tx)
              $th = [Math]::Min(64, $NativeCellH - $ty)
              $sheetG.DrawImage($bgImg, (New-Object System.Drawing.Rectangle(($dx + $tx), ($dy + $ty), $tw, $th)), (New-Object System.Drawing.Rectangle(0, 0, [Math]::Min($bgImg.Width, $tw * 2), [Math]::Min($bgImg.Height, $th * 2))), [System.Drawing.GraphicsUnit]::Pixel)
            }
          }
        } else {
          $sheetG.FillRectangle($slotBrush, $dstRect)
        }
        $sheetG.DrawImage($cellResults[$r * $Cols + $c].Bitmap, $dstRect)
        $sheetG.DrawRectangle($slotBorderPen, $dx, $dy, $NativeCellW, $NativeCellH)
      }
    }

    $curY += $rightGridH

    # Optional small thumbnail strip (44px UI slots / 24px ground pickups)
    if ($PreviewSize -gt 0) {
      $curY += $pad
      $sheetG.DrawString("In-Game Thumbnail Readability (${PreviewSize}x${PreviewSize})", $labelFont, $mutedBrush, $rightX, $curY)
      $curY += 22
      $thumbGap = 8
      $thumbsPerRow = [Math]::Max(1, [int][Math]::Floor(($rightGridW + $thumbGap) / [double]($PreviewSize + $thumbGap)))
      for ($idx = 0; $idx -lt $cellResults.Count; $idx++) {
        $tr = [int][Math]::Floor($idx / [double]$thumbsPerRow)
        $tc = $idx % $thumbsPerRow
        $dx = $rightX + $tc * ($PreviewSize + $thumbGap)
        $dy = $curY + $tr * ($PreviewSize + $thumbGap)
        $dstRect = New-Object System.Drawing.Rectangle($dx, $dy, $PreviewSize, $PreviewSize)
        if ($bgImg) {
          $sheetG.DrawImage($bgImg, $dstRect, (New-Object System.Drawing.Rectangle(0, 0, $bgImg.Width, $bgImg.Height)), [System.Drawing.GraphicsUnit]::Pixel)
        } else {
          $sheetG.FillRectangle($slotBrush, $dstRect)
        }
        $sheetG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBilinear
        $sheetG.DrawImage($cellResults[$idx].Bitmap, $dstRect)
        $sheetG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
        $sheetG.DrawRectangle($slotBorderPen, $dx, $dy, $PreviewSize, $PreviewSize)
      }
      $thumbRows = [int][Math]::Ceiling($cellResults.Count / [double]$thumbsPerRow)
      $curY += $thumbRows * ($PreviewSize + $thumbGap)
    }

    # Optional side-by-side approved reference
    if ($refImg) {
      $curY += $pad
      $sheetG.DrawString("Approved Reference: $([System.IO.Path]::GetFileName($Reference))", $labelFont, $mutedBrush, $rightX, $curY)
      $curY += 22
      $sheetG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBilinear
      $sheetG.DrawImage($refImg, (New-Object System.Drawing.Rectangle($rightX, $curY, $refDrawW, $refDrawH)))
      $sheetG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
      $sheetG.DrawRectangle($slotBorderPen, $rightX, $curY, $refDrawW, $refDrawH)
    }
  } finally {
    $feetPen.Dispose()
    $headPen.Dispose()
    $gridPen.Dispose()
    $slotBorderPen.Dispose()
    $slotBrush.Dispose()
    $mutedBrush.Dispose()
    $textBrush.Dispose()
    $labelFont.Dispose()
    $titleFont.Dispose()
  }

  $sheetBmp.Save($fullOutPath, [System.Drawing.Imaging.ImageFormat]::Png)

  Write-Output "QA Sheet: $fullOutPath"
  Write-Output "Input: ${srcW}x${srcH} (aspect $aspect), grid ${Cols}x${Rows}, key=$KeyColor, mode=$Mode"
  if ($edgeWarnings.Count -gt 0) {
    Write-Output "Edge-touching warnings: $($edgeWarnings -join ', ')"
  } else {
    Write-Output 'Edge-touching warnings: none'
  }
  if ($Mode -eq 'sprite4x4') {
    for ($r = 0; $r -lt $Rows; $r++) {
      $spread = if ($rowFeetMax[$r] -ge $rowFeetMin[$r]) { $rowFeetMax[$r] - $rowFeetMin[$r] } else { -1 }
      Write-Output ("Row {0} feet baseline Y range: {1}..{2} (spread {3} px)" -f ($r + 1), $rowFeetMin[$r], $rowFeetMax[$r], $spread)
    }
  }
} finally {
  foreach ($res in $cellResults) {
    if ($res.Bitmap) { $res.Bitmap.Dispose() }
  }
  if ($sheetG) { $sheetG.Dispose() }
  if ($sheetBmp) { $sheetBmp.Dispose() }
  if ($bgImg) { $bgImg.Dispose() }
  if ($refImg) { $refImg.Dispose() }
  if ($srcBmp) { $srcBmp.Dispose() }
}
